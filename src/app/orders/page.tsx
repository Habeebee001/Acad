"use client";
import { useEffect, useState } from "react";
import OrderDeadline from "@/components/OrderDeadline";
import { isActiveOrder, needsAction, nextStep, sortWorkspaceOrders } from "@/lib/order-workspace";
import UploadFiles from "@/components/UploadFiles";
import OrderActivity from "@/components/OrderActivity";
import Link from "next/link";
import { money, fmtDate, ORDER_STATUS_LABEL } from "@/lib/utils";

export default function Orders() {
  const [orders, setOrders] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, string[]>>({});
  const [review, setReview] = useState<Record<string, { rating: number; comment: string }>>({});
  const [status, setStatus] = useState("loading");
  const [filter, setFilter] = useState("all"), [query, setQuery] = useState(""), [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  const load = async () => {
    try {
      const auth = await fetch("/api/auth/me"); if (!auth.ok) throw Error(); const session = await auth.json();
      if (!session.user) { setUser(null); setStatus("guest"); return; }
      const r = await fetch("/api/orders"); if (!r.ok) throw Error(); const data = await r.json();
      setUser(session.user); setOrders(data.orders || []); setStatus("ready");
    } catch { setStatus("error"); }
  };
  useEffect(() => { load(); }, []);
  const act = async (id: string, action: string) => {
    if (busy) return;
    const confirmations: Record<string,string> = { complete: "Accept this delivery and complete the order? Held funds will be released under the order policy.", cancel: "Cancel this order? The buyer will receive a full wallet refund. This cannot be undone.", dispute: "Open a dispute? The order will be paused for resolution review." };
    if (confirmations[action] && !confirm(confirmations[action])) return;
    setBusy(id); setMsg("");
    try {
      const r = await fetch(`/api/orders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, note: notes[`${id}-${action}`] || "", files: files[id] || [] }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Unable to update order");
      setMsg("Order updated successfully."); await load();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Connection failed. Refresh the order before retrying."); }
    finally { setBusy(""); }
  };
  const submitReview = async (id: string) => {
    if (busy) return; setBusy(id); setMsg("");
    try {
      const rv = review[id] || { rating: 5, comment: "" };
      const r = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: id, ...rv }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Unable to submit review");
      setMsg("Review submitted."); await load();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Unable to submit review. Please try again."); }
    finally { setBusy(""); }
  };
  if (status === "loading") return <p role="status" className="py-24 text-center text-gray-500">Loading your orders…</p>;
  if (status === "error") return <div role="alert" className="py-24 text-center"><p>Your orders could not be loaded.</p><button className="btn-outline mt-4" onClick={load}>Try again</button></div>;
  if (!user) return <div className="py-24 text-center"><h1 className="text-2xl font-semibold">Sign in to your order workspace</h1><Link className="btn-green mt-5" href="/login">Log in</Link></div>;
  const visible = sortWorkspaceOrders(orders, user.id).filter(o => {
    const matches = filter === "all" || (filter === "active" && isActiveOrder(o)) || (filter === "attention" && needsAction(o,user.id)) || o.status === filter;
    return matches && `${o.id} ${o.gig?.title || ""} ${o.packageName} ${o.buyer?.name || ""} ${o.seller?.name || ""}`.toLowerCase().includes(query.toLowerCase());
  });

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12">
      <p className="eyebrow mb-3">Order workspace</p>
      <h1 className="text-3xl sm:text-4xl font-semibold">{user.role === "SELLER" ? "Orders received" : "My orders"}</h1>
      <p className="text-gray-500 mt-1">Manage the details, review deliveries and keep every collaboration moving.</p>
      {msg && <div role="status" className="mt-4 bg-green-50 rounded-lg p-3 text-sm">{msg}</div>}
      <div className="card p-4 mt-7 space-y-4"><div className="flex flex-wrap gap-2" aria-label="Filter orders">{[["all","All orders"],["attention","Needs attention"],["active","Active"],["COMPLETED","Completed"],["CANCELLED","Cancelled"],["DISPUTED","In dispute"]].map(([value,label]) => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)} className={`rounded-lg px-3 py-2 text-sm font-semibold ${filter === value ? "bg-acad-navy text-white" : "text-gray-600 hover:bg-gray-100"}`}>{label}</button>)}</div><label className="block"><span className="sr-only">Search orders by title, person or ID</span><input className="input" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by service, person or order ID" /></label></div>
      <p className="text-xs text-gray-500 mt-4">{visible.length} of {orders.length} orders · All times shown in {Intl.DateTimeFormat().resolvedOptions().timeZone} · Prices in USD</p>
      <div className="space-y-5 mt-5">
        {orders.length === 0 && <div className="card p-10 text-center text-gray-500">No orders yet. <Link href="/gigs" className="text-acad-green font-semibold">Browse gigs</Link></div>}
        {orders.length > 0 && visible.length === 0 && <div className="card p-10 text-center"><p>No orders match this view.</p><button className="btn-outline mt-4" onClick={() => { setQuery(""); setFilter("all"); }}>Clear filters</button></div>}
        {visible.map((o: any) => {
          const isBuyer = o.buyerId === user.id;
          return (
            <article key={o.id} id={`order-${o.id}`} className="card p-5 sm:p-7 scroll-mt-24">
              <div className="flex flex-wrap justify-between gap-3 mb-5 text-xs text-gray-500"><span className="font-mono">ORDER {o.id.slice(0,8).toUpperCase()}</span><span>{isBuyer ? "Your purchase" : o.sellerId === user.id ? "Your sale" : "Administrative view"}</span></div>
              <div className="flex flex-wrap gap-3 items-start">
                <div className="flex-1 min-w-0">
                  <Link href={`/gigs/${o.gigId}`} className="font-bold hover:text-acad-green">{o.gig?.title || "Order"}</Link>
                  <div className="text-sm text-gray-500 mt-1">{o.packageName} package · {isBuyer ? `Seller: ${o.seller?.name}` : `Buyer: ${o.buyer?.name}`}</div>
                  <div className="text-sm mt-1">Total: <b>{money(o.total)}</b> (incl. {money(o.serviceFee)} service fee) · Escrow: <b>{o.escrowStatus}</b> · Revisions: {o.revisionsUsed}/{o.revisionsAllowed}</div>
                  <div className="text-xs text-gray-500 mt-2">Seller commission agreed at checkout: {money(o.sellerCommission ?? Math.round((o.price+o.extrasTotal)*(o.sellerCommissionRate??0.20)*100)/100)} · Seller net: {money(o.price+o.extrasTotal-(o.sellerCommission ?? Math.round((o.price+o.extrasTotal)*(o.sellerCommissionRate??0.20)*100)/100))}</div>
                  {o.customOfferId && <div className="text-sm border border-green-200 bg-green-50 rounded p-3 mt-3"><b>Agreed custom scope</b><p className="whitespace-pre-wrap mt-1">{o.customScope}</p><p className="text-xs mt-2">{o.customDeliveryDays} delivery days · {o.revisionsAllowed} revisions · {money(o.price)} before buyer fees</p></div>}
                  {o.requirements && <div className="text-sm bg-gray-50 rounded p-3 mt-3"><b>Requirements:</b> {o.requirements}</div>}
                  {o.deliveryNote && <div className="text-sm bg-green-50 rounded p-3 mt-2"><b>Delivery note:</b> {o.deliveryNote} {o.deliveryFiles?.length > 0 && <span>· See shared files below.</span>}</div>}
                </div>
                <span className={`badge ${o.status === "COMPLETED" ? "bg-green-100 text-green-700" : o.status === "CANCELLED" ? "bg-red-100 text-red-700" : o.status === "LATE" || o.status === "DISPUTED" ? "bg-yellow-100 text-yellow-800" : "bg-blue-50 text-blue-700"}`}>{ORDER_STATUS_LABEL[o.status] || o.status}</span>
              </div>

              <div className="grid sm:grid-cols-[1fr_auto] gap-4 bg-gray-50 border rounded-lg p-4 mt-5"><div><h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500">Next step</h2><p className="text-sm mt-2">{nextStep(o,user.id)}</p></div><OrderDeadline order={o} /></div>
              <fieldset disabled={!!busy} className="mt-5 min-w-0"><legend className="text-sm font-semibold mb-3">Order actions</legend><div className="flex flex-wrap gap-3 items-start">
                {o.sellerId === user.id && o.status === "QUEUED" && <button onClick={() => act(o.id, "accept")} className="btn-green !py-2">Accept order</button>}
                {o.sellerId === user.id && ["IN_PROGRESS", "QUEUED", "REVISION_REQUESTED", "LATE"].includes(o.status) && (
                  <>
                    <input className="input sm:!w-64" aria-label="Delivery note" placeholder="Delivery note" value={notes[`${o.id}-deliver`] || ""} onChange={(e) => setNotes({ ...notes, [`${o.id}-deliver`]: e.target.value })} />
                    <UploadFiles onChange={ids => setFiles(current => ({ ...current, [o.id]: ids }))} />
                    <button onClick={() => act(o.id, "deliver")} className="btn-green !py-2"> Deliver</button>
                  </>
                )}
                {isBuyer && o.status === "DELIVERED" && (
                  <>
                    <input className="input sm:!w-64" aria-label="Revision request note" placeholder="Revision request note" value={notes[`${o.id}-revision`] || ""} onChange={(e) => setNotes({ ...notes, [`${o.id}-revision`]: e.target.value })} />
                    <button disabled={o.revisionsUsed >= o.revisionsAllowed} title={o.revisionsUsed >= o.revisionsAllowed ? "All included revisions have been used" : "Request a revision"} onClick={() => act(o.id, "revision")} className="btn-outline !py-2"> Request revision</button>
                    <button onClick={() => act(o.id, "complete")} className="btn-green !py-2"> Accept & complete</button>
                  </>
                )}
                {["QUEUED", "IN_PROGRESS", "LATE", "REVISION_REQUESTED"].includes(o.status) && <button onClick={() => act(o.id, "cancel")} className="btn-outline !py-2 !text-red-600">Cancel (full refund)</button>}
                {["QUEUED", "DELIVERED", "IN_PROGRESS", "LATE", "REVISION_REQUESTED"].includes(o.status) && (
                  <details className="w-full border-t pt-4 mt-2"><summary className="cursor-pointer text-sm text-gray-600 font-medium">Need help? Open a dispute</summary><div className="flex flex-wrap gap-3 mt-3">
                    <input className="input sm:!w-56" aria-label="Dispute reason" placeholder="Dispute reason" value={notes[`${o.id}-dispute`] || ""} onChange={(e) => setNotes({ ...notes, [`${o.id}-dispute`]: e.target.value })} />
                    <button onClick={() => act(o.id, "dispute")} className="btn-outline !py-2"> Open dispute</button>
                  </div></details>
                )}
              </div>{busy === o.id && <p role="status" className="text-sm text-gray-500 mt-3">Saving your update…</p>}</fieldset>
              {["COMPLETED", "CANCELLED", "DISPUTED"].includes(o.status) && <p className="text-xs text-gray-500 mt-3">No delivery actions are available in this status.</p>}
              <OrderActivity id={o.id} version={o.updatedAt} />
              {isBuyer && o.status === "COMPLETED" && (
                <div className="mt-4 border-t pt-4 flex flex-wrap gap-2 items-center">
                  <span className="text-sm font-semibold">Leave a review:</span>
                  <select aria-label="Review rating" className="input !w-28" value={review[o.id]?.rating || 5} onChange={(e) => setReview({ ...review, [o.id]: { ...(review[o.id] || { comment: "" }), rating: Number(e.target.value) } })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}</select>
                  <input className="input sm:!w-72" aria-label="Review comment" placeholder="Your review…" value={review[o.id]?.comment || ""} onChange={(e) => setReview({ ...review, [o.id]: { ...(review[o.id] || { rating: 5 }), comment: e.target.value } })} />
                  <button disabled={!!busy} onClick={() => submitReview(o.id)} className="btn-green !py-2">Submit review</button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
