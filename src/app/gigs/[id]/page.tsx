"use client";
import {buyerServiceFee} from "@/lib/pricing";
import Link from "next/link";
import UploadFiles from "@/components/UploadFiles";
import ReportButton from "@/components/ReportButton";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { formatRating, money, fmtDate, stars } from "@/lib/utils";

export default function GigDetail() {
  const { id } = useParams();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [tier, setTier] = useState(1);
  const [extras, setExtras] = useState<number[]>([]);
  const [requirementFiles, setRequirementFiles] = useState<string[]>([]);
  const [requirements, setRequirements] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    fetch(`/api/gigs/${id}`).then((r) => r.json()).then((d) => { setData(d); if (d.gig?.packages?.length > 1) setTier(1); });
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setUser(d.user));
  }, [id]);

  if (!data) return <div className="max-w-7xl mx-auto px-4 py-20 text-center text-gray-500">Loading gig…</div>;
  const { gig, seller, reviews } = data;
  if (!gig) return <div className="p-12 text-center">Service unavailable.</div>;
  const pkg = gig.packages[tier] || gig.packages[0];
  const extrasTotal = extras.reduce((s, i) => s + (gig.extras[i]?.price || 0), 0);
  const subtotal = pkg.price + extrasTotal;
  const serviceFee = buyerServiceFee(subtotal,data.feePolicy);
  const total = subtotal + serviceFee;

  const order = async () => {
    setErr(""); setOk("");
    const r = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gigId: gig.id, packageTier: tier, extras: extras.map((i) => gig.extras[i]), requirements, requirementFiles,feePolicyVersion:data.feePolicy?.version }) });
    const d = await r.json();
    if (!r.ok) return setErr(d.error || "Order failed");
    setOk(" Order placed! Payment held in escrow. Redirecting to your orders…");
    setTimeout(() => router.push("/orders"), 1200);
  };

  const contact = async () => {
    if (!user) return router.push("/login");
    if (!msg.trim()) return setErr("Write a message first");
    const r = await fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ receiverId: seller.id, gigId: gig.id, body: msg }) });
    if (r.ok) { setOk(" Message sent! Check your inbox."); setMsg(""); }
    else setErr("Failed to send message");
  };

  const fav = async () => {
    const r = await fetch("/api/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gigId: gig.id }) });
    const d = await r.json(); setOk(d.favorited ? " Added to favorites" : "Removed from favorites");
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <div className="text-sm text-gray-500 mb-4">{gig.category} / {gig.subcategory} / {gig.discipline}</div>
      <div className="grid lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2">
          <h1 className="text-3xl font-extrabold leading-tight">{gig.title}</h1>
          <div className="flex items-center gap-3 mt-4">
            <span className="w-10 h-10 rounded-full bg-acad-green text-white flex items-center justify-center font-bold">{seller?.name?.[0]}</span>
            <div><b>{seller?.name}</b> <span className="badge bg-green-50 text-acad-green">{seller?.sellerLevel}</span><div className="text-xs text-gray-500">{seller?.isOnline ? " Online" : " Offline"} · {seller?.country} · Member since {fmtDate(seller?.memberSince)}</div></div>
            <span className="ml-auto text-sm"><span style={{ color: "#f5b301" }}>{stars(gig.rating || 0)}</span> <b>{gig.ratingCount ? formatRating(gig.rating) : "New"}</b> ({gig.ratingCount || 0} reviews)</span>
          </div>

          {gig.images?.[0] && <img src={gig.images[0]} alt="" className="w-full h-80 object-cover rounded-xl mt-6" />}
          <div className="card p-6 mt-6">
            <h2 className="font-bold text-lg mb-3">About this service</h2>
            <p className="text-gray-700 whitespace-pre-wrap">{gig.description}</p>
            <div className="flex flex-wrap gap-2 mt-4">{(gig.tags || []).map((t: string) => <span key={t} className="badge bg-gray-100">{t}</span>)}</div>
          </div>

          <div className="card p-6 mt-6">
            <div className="flex items-center justify-between gap-3 mb-3"><h2 className="font-bold text-lg">About the seller</h2><Link className="text-sm text-acad-green font-semibold" href={`/sellers/${seller.id}`}>View seller profile →</Link></div>
            <p className="text-gray-700">{seller?.bio}</p>
            <div className="grid grid-cols-2 gap-4 mt-4 text-sm">
              <div><span className="text-gray-500">From</span><br /><b>{seller?.country || "—"}</b></div>
              <div><span className="text-gray-500">Languages</span><br /><b>{(seller?.languages || []).join(", ")}</b></div>
              <div><span className="text-gray-500">Skills</span><br /><b>{(seller?.skills || []).join(", ") || "—"}</b></div>
              <div><span className="text-gray-500">Rating</span><br /><b>{seller?.ratingCount ? formatRating(seller.rating) : "New"} ({seller?.ratingCount || 0} reviews)</b></div>
            </div>
          </div>

          <div className="card p-6 mt-6">
            <h2 className="font-bold text-lg mb-4">Reviews ({reviews?.length || 0})</h2>
            {(!reviews || reviews.length === 0) ? <p className="text-gray-500 text-sm">No reviews yet. Be the first to order!</p> : reviews.map((r: any) => (
              <div key={r.id} className="border-b py-4 last:border-0">
                <div className="flex items-center gap-2"><span className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center font-bold text-xs">{r.buyer?.name?.[0]}</span><b className="text-sm">{r.buyer?.name}</b><span style={{ color: "#f5b301" }}>{stars(r.rating)}</span><span className="text-xs text-gray-400">{fmtDate(r.createdAt)}</span></div>
                <p className="text-sm mt-2">{r.comment}</p>
              </div>
            ))}
          </div>

          {gig.faqs?.length > 0 && (
            <div className="card p-6 mt-6"><h2 className="font-bold text-lg mb-3">FAQ</h2>{gig.faqs.map((f: any, i: number) => <div key={i} className="py-2 border-b last:border-0"><b className="text-sm">{f.q}</b><p className="text-sm text-gray-600">{f.a}</p></div>)}</div>
          )}
        </div>

        {/* Order card */}
        <div>
          <div className="card p-6 sticky top-24">
            <div className="flex border-b">
              {gig.packages.map((p: any, i: number) => (
                <button key={i} onClick={() => setTier(i)} className={`flex-1 py-3 text-sm font-bold border-b-2 ${tier === i ? "border-acad-green text-acad-green" : "border-transparent text-gray-500"}`}>{p.name}</button>
              ))}
            </div>
            <div className="py-4">
              <div className="flex justify-between items-center"><span className="text-sm text-gray-500">{pkg.name} package</span><span className="text-2xl font-extrabold">{money(pkg.price)}</span></div>
              <p className="text-sm text-gray-600 mt-2">{pkg.features?.join(" · ")}</p>
              <ul className="text-sm mt-3 space-y-1">
                <li> Delivery in <b>{pkg.deliveryDays} days</b></li>
                <li> <b>{pkg.revisions}</b> revisions included</li>
                <li> Escrow-protected payment</li>
              </ul>
            </div>
            {gig.extras?.length > 0 && (
              <div className="border-t pt-4">
                <div className="label">Gig extras</div>
                {gig.extras.map((e: any, i: number) => (
                  <label key={i} className="flex items-center gap-2 text-sm py-1.5"><input type="checkbox" checked={extras.includes(i)} onChange={() => setExtras(extras.includes(i) ? extras.filter((x) => x !== i) : [...extras, i])} /> {e.name} <span className="ml-auto font-semibold">+{money(e.price)}</span></label>
                ))}
              </div>
            )}
            <div className="border-t mt-4 pt-4 text-sm space-y-1">
              <div className="flex justify-between"><span>Subtotal</span><span>{money(subtotal)}</span></div>
              <div className="flex justify-between text-gray-500"><span>Service fee ({Number(((data.feePolicy?.buyerRate??0.05)*100).toFixed(2))}%, min {money(data.feePolicy?.buyerMinimum??2)})</span><span>{money(serviceFee)}</span></div>
              <div className="flex justify-between font-extrabold text-base"><span>Total</span><span>{money(total)}</span></div>
            </div>
            <div className="mt-4"><label className="label">Requirements for seller</label><textarea className="input" rows={3} value={requirements} onChange={(e) => setRequirements(e.target.value)} placeholder={gig.requirements || "Describe your assignment/project…"} /></div>
            <UploadFiles onChange={setRequirementFiles} />
            {err && <div className="mt-3 bg-red-50 text-red-700 text-sm rounded-lg p-3">{err}</div>}
            {ok && <div className="mt-3 bg-green-50 text-green-700 text-sm rounded-lg p-3">{ok}</div>}
            <button onClick={order} className="btn-green w-full mt-4">Continue · {money(total)}</button>
            <button onClick={contact} className="btn-outline w-full mt-2"> Contact seller</button>
            <ReportButton targetId={gig.id} targetType="gig" />
            <button onClick={fav} className="w-full mt-2 text-sm text-gray-500 hover:text-red-500"> Save to favorites</button>
            <textarea className="input mt-3" rows={2} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Ask the seller a question…" />
            <p className="text-xs text-gray-400 mt-3 text-center"> Simulated escrow · cancellation rules apply · See <a href="/policies" className="underline">policies</a></p>
          </div>
        </div>
      </div>
    </div>
  );
}
