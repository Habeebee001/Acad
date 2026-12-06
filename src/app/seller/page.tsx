"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import SellerProgress from "@/components/SellerProgress";
import { money } from "@/lib/utils";
export default function SellerWorkspace() {
  const [data, setData] = useState<any>(null), [message, setMessage] = useState(""), [filter, setFilter] = useState("ALL"), [busy, setBusy] = useState("");
  const load = async () => { try { const r = await fetch("/api/seller/gigs"); setData(await r.json()); } catch { setMessage("Unable to load gigs. Please retry."); } };
  useEffect(() => { void load(); }, []);
  async function act(id: string, action: string) {
    if (action === "DELETED" && !confirm("Delete this gig? It will be removed from your listings and cannot be restored. Existing order and review records will be preserved.")) return;
    setBusy(id); setMessage("");
    try {
      const r = await fetch(`/api/gigs/${id}`, { method: action === "DELETED" ? "DELETE" : "PATCH", headers: { "Content-Type": "application/json" }, ...(action === "DELETED" ? {} : { body: JSON.stringify({ status: action }) }) });
      const d = await r.json(); setMessage(r.ok ? "Gig updated." : d.error); await load();
    } catch { setMessage("Unable to update gig."); } finally { setBusy(""); }
  }
  if (data?.error) return <div className="max-w-4xl mx-auto p-10"><h1 className="text-2xl font-bold">Seller workspace</h1><p className="my-4">{data.error}</p><Link className="btn-green" href="/profile">Set up your seller profile</Link></div>;
  const gigs = (data?.gigs || []).filter((g: any) => filter === "ALL" || g.status === filter);
  return <div className="max-w-7xl mx-auto px-4 py-10"><div className="flex justify-between flex-wrap gap-4"><div><h1 className="text-3xl font-extrabold">Seller workspace</h1><p className="text-gray-500 mt-1">Manage your services and build your reputation.</p></div>{data?.progress.availableSlots > 0 ? <Link className="btn-green self-start" href="/gigs/new">+ Create gig</Link> : <span className="badge bg-gray-100 self-start">No gig slots available</span>}</div><SellerProgress key={`${data?.progress.level.key}-${data?.progress.gigCount}`} /><div className="flex gap-2 flex-wrap my-6">{["ALL", "ACTIVE", "PAUSED", "ARCHIVED"].map(s => <button key={s} onClick={() => setFilter(s)} className={filter === s ? "btn-green" : "btn-outline"}>{s.toLowerCase()} ({(data?.gigs || []).filter((g: any) => s === "ALL" || g.status === s).length})</button>)}</div>{message && <p role="status" className="bg-gray-100 p-3 rounded mb-4">{message}</p>}<div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">{gigs.map((g: any) => <article key={g.id} className="card p-5"><p className="text-xs text-gray-500 mb-2">{g.status} {g.moderationHold ? "· Admin review required" : ""}</p><h2 className="font-bold">{g.title}</h2><p className="text-sm text-gray-500 my-3">From {money(Math.min(...g.packages.map((p: any) => p.price)))} · {g.ordersCount} orders · {g.views} views</p><div className="flex gap-2 flex-wrap"><Link href={`/gigs/${g.id}/edit`} className="btn-outline !px-3 !py-2">Edit</Link>{g.status === "ACTIVE" && <><Link href={`/gigs/${g.id}`} className="btn-outline !px-3 !py-2">View</Link><button disabled={busy === g.id} className="btn-outline !px-3 !py-2" onClick={() => act(g.id, "PAUSED")}>Pause</button></>}{g.status !== "ACTIVE" && <button disabled={busy === g.id || g.moderationHold} className="btn-green !px-3 !py-2 disabled:opacity-40" onClick={() => act(g.id, "ACTIVE")}>{g.status === "ARCHIVED" ? "Restore" : "Activate"}</button>}{g.status !== "ARCHIVED" && <button disabled={busy === g.id} className="btn-outline !px-3 !py-2" onClick={() => act(g.id, "ARCHIVED")}>Archive</button>}<button disabled={busy === g.id} className="btn-outline !px-3 !py-2 text-red-700" onClick={() => act(g.id, "DELETED")}>Delete</button></div></article>)}</div>{data && gigs.length === 0 && <p className="card p-10 text-center text-gray-500">No gigs in this category.</p>}</div>;
}
