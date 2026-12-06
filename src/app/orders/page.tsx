"use client";
import { useEffect, useState } from "react";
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
  const [msg, setMsg] = useState("");

  const load = () => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setUser(d.user));
    fetch("/api/orders").then((r) => r.json()).then((d) => setOrders(d.orders || []));
  };
  useEffect(load, []);

  const act = async (id: string, action: string) => {
    const r = await fetch(`/api/orders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, note: notes[id] || "", files: files[id] || [] }) });
    const d = await r.json();
    setMsg(r.ok ? "✅ Done!" : d.error || "Failed");
    load();
  };

  const submitReview = async (id: string) => {
    const rv = review[id] || { rating: 5, comment: "" };
    const r = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: id, rating: rv.rating, comment: rv.comment }) });
    const d = await r.json(); setMsg(r.ok ? "⭐ Review submitted!" : d.error); load();
  };

  if (!user) return <div className="max-w-7xl mx-auto px-4 py-20 text-center text-gray-500">Loading… <a href="/login" className="text-acad-green font-semibold">Log in</a></div>;

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-extrabold">{user.role === "SELLER" ? "Orders received" : "My orders"}</h1>
      <p className="text-gray-500 mt-1">Escrow lifecycle: Queued → In Progress → Delivered → Revision / Complete → Funds released.</p>
      {msg && <div className="mt-4 bg-green-50 rounded-lg p-3 text-sm">{msg}</div>}
      <div className="space-y-5 mt-8">
        {orders.length === 0 && <div className="card p-10 text-center text-gray-500">No orders yet. <Link href="/gigs" className="text-acad-green font-semibold">Browse gigs</Link></div>}
        {orders.map((o: any) => {
          const isBuyer = o.buyerId === user.id;
          return (
            <div key={o.id} className="card p-6">
              <div className="flex flex-wrap gap-3 items-start">
                <div className="flex-1 min-w-[240px]">
                  <Link href={`/gigs/${o.gigId}`} className="font-bold hover:text-acad-green">{o.gig?.title || "Order"}</Link>
                  <div className="text-sm text-gray-500 mt-1">{o.packageName} package · {isBuyer ? `Seller: ${o.seller?.name}` : `Buyer: ${o.buyer?.name}`} · Due {fmtDate(o.dueDate)}</div>
                  <div className="text-sm mt-1">Total: <b>{money(o.total)}</b> (incl. {money(o.serviceFee)} service fee) · Escrow: <b>{o.escrowStatus}</b> · Revisions: {o.revisionsUsed}/{o.revisionsAllowed}</div>
                  {o.customOfferId && <div className="text-sm border border-green-200 bg-green-50 rounded p-3 mt-3"><b>Agreed custom scope</b><p className="whitespace-pre-wrap mt-1">{o.customScope}</p><p className="text-xs mt-2">{o.customDeliveryDays} delivery days · {o.revisionsAllowed} revisions · {money(o.price)} before buyer fees</p></div>}
                  {o.requirements && <div className="text-sm bg-gray-50 rounded p-3 mt-3"><b>Requirements:</b> {o.requirements}</div>}
                  {o.deliveryNote && <div className="text-sm bg-green-50 rounded p-3 mt-2"><b>Delivery note:</b> {o.deliveryNote} {o.deliveryFiles?.length > 0 && <span>· See shared files below.</span>}</div>}
                </div>
                <span className={`badge ${o.status === "COMPLETED" ? "bg-green-100 text-green-700" : o.status === "CANCELLED" ? "bg-red-100 text-red-700" : o.status === "LATE" || o.status === "DISPUTED" ? "bg-yellow-100 text-yellow-800" : "bg-blue-50 text-blue-700"}`}>{ORDER_STATUS_LABEL[o.status] || o.status}</span>
              </div>

              <div className="flex flex-wrap gap-2 mt-4">
                {!isBuyer && o.status === "QUEUED" && <button onClick={() => act(o.id, "accept")} className="btn-green !py-2">Accept order</button>}
                {!isBuyer && ["IN_PROGRESS", "QUEUED", "REVISION_REQUESTED", "LATE"].includes(o.status) && (
                  <>
                    <input className="input !w-64" placeholder="Delivery note" value={notes[o.id] || ""} onChange={(e) => setNotes({ ...notes, [o.id]: e.target.value })} />
                    <UploadFiles onChange={ids => setFiles(current => ({ ...current, [o.id]: ids }))} />
                    <button onClick={() => act(o.id, "deliver")} className="btn-green !py-2">📦 Deliver</button>
                  </>
                )}
                {isBuyer && o.status === "DELIVERED" && (
                  <>
                    <input className="input !w-64" placeholder="Revision request note" value={notes[o.id] || ""} onChange={(e) => setNotes({ ...notes, [o.id]: e.target.value })} />
                    <button onClick={() => act(o.id, "revision")} className="btn-outline !py-2">🔄 Request revision</button>
                    <button onClick={() => act(o.id, "complete")} className="btn-green !py-2">✅ Accept & complete</button>
                  </>
                )}
                {["QUEUED", "IN_PROGRESS", "LATE"].includes(o.status) && <button onClick={() => act(o.id, "cancel")} className="btn-outline !py-2 !text-red-600">Cancel (full refund)</button>}
                {["DELIVERED", "IN_PROGRESS", "LATE"].includes(o.status) && (
                  <>
                    <input className="input !w-56" placeholder="Dispute reason" value={notes[o.id] || ""} onChange={(e) => setNotes({ ...notes, [o.id]: e.target.value })} />
                    <button onClick={() => act(o.id, "dispute")} className="btn-outline !py-2">⚖️ Open dispute</button>
                  </>
                )}
              </div>

              <OrderActivity id={o.id} />
              {isBuyer && o.status === "COMPLETED" && (
                <div className="mt-4 border-t pt-4 flex flex-wrap gap-2 items-center">
                  <span className="text-sm font-semibold">Leave a review:</span>
                  <select className="input !w-28" value={review[o.id]?.rating || 5} onChange={(e) => setReview({ ...review, [o.id]: { ...(review[o.id] || { comment: "" }), rating: Number(e.target.value) } })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}</select>
                  <input className="input !w-72" placeholder="Your review…" value={review[o.id]?.comment || ""} onChange={(e) => setReview({ ...review, [o.id]: { ...(review[o.id] || { rating: 5 }), comment: e.target.value } })} />
                  <button onClick={() => submitReview(o.id)} className="btn-green !py-2">Submit review</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
