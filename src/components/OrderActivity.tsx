"use client";
import { useState } from "react";
export default function OrderActivity({ id }: { id: string }) {
  const [data, setData] = useState<any>(null), [open, setOpen] = useState(false);
  return <div className="mt-4 border-t pt-3 text-sm"><button className="text-acad-green font-semibold" onClick={async () => { setOpen(!open); const r = await fetch(`/api/orders/${id}/activity`); setData(await r.json()); }}>Activity & shared files {open ? "−" : "+"}</button>{open && <div className="space-y-3 mt-3">{data?.error && <p>{data.error}</p>}{data?.events?.map((e: any) => <div key={e.id}><b>{e.action.replaceAll("_", " ")}</b><span className="text-xs text-gray-500 ml-2">{new Date(e.createdAt).toLocaleString()}</span><p className="text-gray-600 whitespace-pre-wrap">{e.note}</p></div>)}{data?.files?.map((f: any) => <a key={f.id} className="block text-acad-green underline" href={`/api/uploads/${f.id}/download`} target="_blank" rel="noreferrer">{f.name} · {f.status}</a>)}</div>}</div>;
}
