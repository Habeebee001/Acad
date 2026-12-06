"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import UploadFiles from "./UploadFiles";
import { money } from "@/lib/utils";
import { buyerServiceFee } from "@/lib/pricing";

export default function CustomOffers({ conversation, user, offers, refresh }: { conversation: any; user: any; offers: any[]; refresh: () => void }) {
  const [policy,setPolicy]=useState<any>(null);
  useEffect(()=>{fetch("/api/fees").then(r=>r.json()).then(d=>setPolicy(d.policy)).catch(()=>{});},[conversation.id]);
  const [gigs, setGigs] = useState<any[]>([]), [show, setShow] = useState(false), [busy, setBusy] = useState(""), [message, setMessage] = useState("");
  const [requirements, setRequirements] = useState<Record<string, string>>({}), [files, setFiles] = useState<Record<string, string[]>>({});
  const [requestId, setRequestId] = useState("");
  const [form, setForm] = useState({ gigId: "", title: "", scope: "", price: 50, deliveryDays: 7, revisions: 2, expiresInDays: 7 });
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    if (user?.role === "SELLER" || user?.role === "ADMIN") fetch("/api/seller/gigs").then(r => r.json()).then(d => {
      const available = (d.gigs || []).filter((g: any) => g.status === "ACTIVE" && (!conversation.gigId || g.id === conversation.gigId));
      setGigs(available); setForm(f => ({ ...f, gigId: available[0]?.id || "" }));
    }).catch(() => setMessage("Unable to load your gigs."));
    setRequestId(crypto.randomUUID());
    return () => clearInterval(timer);
  }, [conversation.id, user?.id]);
  async function create(e: React.FormEvent) {
    e.preventDefault(); if (busy) return; setBusy("create"); setMessage("");
    try {
      const r = await fetch("/api/offers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, conversationId: conversation.id, requestId }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error);
      setShow(false); setForm(f => ({ ...f, title: "", scope: "" })); setRequestId(crypto.randomUUID()); setMessage("Offer sent. No money moves until the buyer accepts."); refresh();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Unable to send offer"); }
    finally { setBusy(""); }
  }
  async function act(offer: any, action: string) {
    if (busy) return;
    if(action==="accept"&&!policy){setMessage("Fee information is unavailable. Reload before accepting.");return;}
    if (action === "accept" && !confirm(`Accept this offer for ${money(offer.price + buyerServiceFee(offer.price,policy||undefined))}, including the service fee? This reserves your wallet credit.`)) return;
    setBusy(offer.id); setMessage("");
    try {
      const r = await fetch(`/api/offers/${offer.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, feePolicyVersion:policy?.version, requirements: requirements[offer.id] || "", files: files[offer.id] || [] }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error);
      setMessage(action === "accept" ? "Offer accepted. Your order is available in Orders." : `Offer ${d.offer.status.toLowerCase()}.`); refresh();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Unable to update offer"); refresh(); }
    finally { setBusy(""); }
  }
  return <section className="border-b p-4 space-y-4 bg-gray-50" aria-label="Custom offers">
    <div className="flex justify-between items-center gap-3"><h2 className="font-bold">Custom offers {offers.length > 0 && `(${offers.length})`}</h2>{gigs.length > 0 && <button className="btn-outline !py-2 !px-3 text-sm" onClick={() => setShow(!show)}>{show ? "Close composer" : "Create custom offer"}</button>}</div>
    {message && <p role="status" className="text-sm bg-white border p-3 rounded-lg">{message}</p>}
    {show && <form onSubmit={create} className="bg-white border rounded-lg p-4 space-y-3">
      <p className="text-xs text-gray-500">Offer terms are fixed once sent. Withdraw an open offer and send a new one to change its terms.</p>
      <label className="block text-sm font-semibold">Service<select className="input mt-1" value={form.gigId} onChange={e => setForm({ ...form, gigId: e.target.value })}>{gigs.map(g => <option key={g.id} value={g.id}>{g.title}</option>)}</select></label>
      <label className="block text-sm font-semibold">Offer title<input required minLength={5} maxLength={160} className="input mt-1" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Research mentoring and feedback session" /></label>
      <label className="block text-sm font-semibold">Scope and deliverables<textarea required minLength={20} maxLength={5000} rows={3} className="input mt-1" value={form.scope} onChange={e => setForm({ ...form, scope: e.target.value })} placeholder="Describe exactly what is included, deliverables and exclusions…" /></label>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[{ key: "price", label: "Price (USD)", min: 5, max: 10000, step: "0.01" }, { key: "deliveryDays", label: "Delivery days", min: 1, max: 180 }, { key: "revisions", label: "Revisions", min: 0, max: 20 }, { key: "expiresInDays", label: "Valid for (days)", min: 1, max: 30 }].map(field => <label key={field.key} className="text-xs font-semibold">{field.label}<input required className="input mt-1" type="number" min={field.min} max={field.max} step={field.step || "1"} value={form[field.key as keyof typeof form]} onChange={e => setForm({ ...form, [field.key]: Number(e.target.value) })} /></label>)}</div>
      <p className="text-sm">Estimated buyer payment <b>{money(form.price + buyerServiceFee(form.price,policy||undefined))}</b> including the service fee. Delivery time starts on acceptance.</p>
      <button className="btn-green disabled:opacity-50" disabled={!!busy || !requestId}>{busy === "create" ? "Sending…" : "Send offer"}</button>
    </form>}
    <div className="space-y-3 max-h-[480px] overflow-auto">{offers.map(offer => {
      const buyer = user?.id === offer.buyerId, expired = offer.status === "OPEN" && Date.parse(offer.expiresAt) <= now;
      const open = offer.status === "OPEN" && !expired, fee = buyerServiceFee(offer.price,policy||undefined);
      return <article key={offer.id} className="bg-white border border-green-200 rounded-xl p-4">
        <div className="flex justify-between gap-3"><h3 className="font-bold text-sm">{offer.title}</h3><span className="badge bg-gray-100 self-start">{expired ? "EXPIRED" : offer.status}</span></div>
        <p className="text-sm whitespace-pre-wrap text-gray-600 mt-2">{offer.scope}</p>
        <div className="flex flex-wrap gap-3 text-sm mt-3"><b>{money(offer.price)}</b><span>{offer.deliveryDays} delivery days</span><span>{offer.revisions} revisions</span></div>
        <p className="text-xs text-gray-500 mt-2">Expires {new Date(offer.expiresAt).toLocaleString()} · Delivery starts when accepted.</p>
        <p className="text-sm mt-2">{policy?"Current service fee":"Estimated service fee (reload to confirm)"}: {money(fee)} · Buyer total: <b>{money(offer.price + fee)}</b></p>
        {open && buyer && <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Add order requirements or files (optional)</summary><textarea className="input my-2" maxLength={5000} value={requirements[offer.id] || ""} onChange={e => setRequirements({ ...requirements, [offer.id]: e.target.value })} placeholder="Additional instructions within the agreed scope…" /><UploadFiles onChange={ids => setFiles(current => ({ ...current, [offer.id]: ids }))} /></details>}
        {open && <div className="flex gap-2 mt-3">{buyer ? <><button disabled={!!busy} className="btn-green !py-2 text-sm disabled:opacity-50" onClick={() => act(offer, "accept")}>{busy === offer.id ? "Processing…" : "Accept & place order"}</button><button disabled={!!busy} className="btn-outline !py-2 text-sm" onClick={() => act(offer, "decline")}>Decline</button></> : <button disabled={!!busy} className="btn-outline !py-2 text-sm" onClick={() => act(offer, "withdraw")}>Withdraw offer</button>}</div>}
        {offer.orderId && <Link href="/orders" className="inline-block mt-3 text-sm text-acad-green font-bold">View order →</Link>}
      </article>;
    })}</div>
  </section>;
}
