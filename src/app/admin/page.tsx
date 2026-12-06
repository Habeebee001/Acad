"use client";
import SuperAdminPanel from "@/components/SuperAdminPanel";
import AdminSetup from "@/components/AdminSetup";
import StorageCheck from "@/components/StorageCheck";
import ModerationPanel from "@/components/ModerationPanel";
import { useEffect, useState } from "react";
import { formatRating, money, fmtDate } from "@/lib/utils";

export default function Admin() {
  const [data, setData] = useState<any>(null);
  const [page,setPage]=useState(0), [error,setError]=useState(""), [showModeration,setShowModeration]=useState(false);
  const [msg, setMsg] = useState("");
  const load = async () => {setError("");try{const r=await fetch(`/api/admin?page=${page}`,{signal:AbortSignal.timeout(15000)});const d=await r.json();if(!r.ok)throw Error(d.error||"Admin could not be loaded");setData(d);}catch(e){setError(e instanceof Error?e.message:"Admin could not be loaded");}};
  useEffect(() => { void load(); }, [page]);
  const act = async (action: string, id: string, resolution?: string) => {
    const r = await fetch("/api/admin", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, id, resolution }) });
    setMsg(r.ok ? " Done" : "Failed"); load();
  };
  if (!data) return <div className="max-w-7xl mx-auto px-4 py-20 text-center text-gray-500"><p role={error?"alert":"status"}>{error||"Loading admin overview…"}</p>{error==="Admin only"&&<AdminSetup/>}{error&&error!=="Admin only"&&<button className="btn-outline mt-4" onClick={()=>void load()}>Retry</button>}</div>;
  const s = data.stats;
  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-extrabold">Admin Panel </h1>
      <SuperAdminPanel superAdmin={data.viewer?.isSuperAdmin===true}/>
      <StorageCheck />
      {msg && <div className="mt-4 bg-green-50 rounded p-3 text-sm">{msg}</div>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 mt-8">
        {[["Users", s.users], ["Gigs", s.gigs], ["Orders", s.orders], ["Platform revenue", money(s.revenue)], ["Open disputes", s.openDisputes]].map(([k, v]) => (
          <div key={k as string} className="card p-5"><div className="text-sm text-gray-500">{k}</div><div className="text-2xl font-extrabold mt-1">{v}</div></div>
        ))}
      </div>
      <button className="btn-outline mt-6" onClick={()=>setShowModeration(v=>!v)}>{showModeration?"Hide moderation tools":"Load moderation tools"}</button>
      {showModeration&&<ModerationPanel />}
      {error&&<p role="alert">{error}</p>}
      <div className="flex gap-3 items-center mt-6"><button className="btn-outline" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous records</button><span>Page {page+1} · up to 30 records per section</span><button className="btn-outline" disabled={!data.hasMore} onClick={()=>setPage(p=>p+1)}>Next records</button></div>
      <div className="card p-6 mt-8">
        <h2 className="font-bold mb-3"> Disputes (Resolution Center)</h2>
        {data.disputes.length === 0 ? <p className="text-gray-500 text-sm">No disputes.</p> : data.disputes.map((d: any) => (
          <div key={d.id} className="border rounded-lg p-4 mb-3 flex flex-wrap gap-3 items-center">
            <div className="flex-1"><b>Order {d.orderId.slice(0, 8)}…</b><div className="text-sm text-gray-600">{d.reason} · {d.status} · {fmtDate(d.createdAt)}</div></div>
            {d.status === "OPEN" && <><button onClick={() => act("resolve_dispute", d.id, "REFUND_BUYER")} className="btn-outline !py-2">Refund buyer</button><button onClick={() => act("resolve_dispute", d.id, "RELEASE_SELLER")} className="btn-green !py-2">Release to seller</button></>}
          </div>
        ))}
      </div>
      <div className="card p-6 mt-6">
        <h2 className="font-bold mb-3"> Users</h2>
        <div className="overflow-auto"><table className="w-full text-sm"><thead><tr className="text-left text-gray-500 border-b"><th className="py-2">Name</th><th>Role</th><th>Balance</th><th>Earnings</th><th>Rating</th><th></th></tr></thead><tbody>{data.users.map((u: any) => <tr key={u.id} className="border-b"><td className="py-2">{u.name} <span className="text-gray-400">({u.email})</span></td><td>{u.role}</td><td>{money(u.balance)}</td><td>{money(u.earnings)}</td><td> {formatRating(u.rating)}</td><td><button onClick={() => act("delete_user", u.id)} className="text-red-600 text-xs">Suspend</button></td></tr>)}</tbody></table></div>
      </div>
      <div className="card p-6 mt-6">
        <h2 className="font-bold mb-3"> All gigs</h2>
        {data.gigs.map((g: any) => <div key={g.id} className="flex items-center gap-3 border-b py-2 text-sm"><span className="flex-1 line-clamp-1">{g.title}</span><span>{g.status}</span><button onClick={() => act("delete_gig", g.id)} className="text-red-600 text-xs">Remove</button></div>)}
      </div>
    </div>
  );
}
