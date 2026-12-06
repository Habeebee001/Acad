"use client";
import { useEffect, useState } from "react";
export default function OrderActivity({ id, version }: { id: string; version?: string }) {
 const [data,setData] = useState<any>(null), [open,setOpen] = useState(false), [status,setStatus] = useState("loading"), [retry,setRetry] = useState(0);
 useEffect(() => {
  if (!open) return;
  let current = true; setStatus("loading");
  fetch(`/api/orders/${id}/activity`).then(r => { if (!r.ok) throw Error(); return r.json(); }).then(d => { if (current) { setData(d); setStatus("ready"); } }).catch(() => { if (current) setStatus("error"); });
  return () => { current = false; };
 }, [id,version,open,retry]);
 return <section className="mt-6 border-t pt-5 text-sm"><button aria-expanded={open} aria-controls={`activity-${id}`} className="text-acad-green font-semibold" onClick={() => setOpen(!open)}>Delivery history & shared files {open ? "−" : "+"}</button>{open && <div id={`activity-${id}`} className="mt-5 grid md:grid-cols-2 gap-6">
  {status === "loading" ? <p role="status" className="text-gray-500">Loading order history…</p> : status === "error" ? <p role="alert">History could not be loaded. <button className="underline text-acad-green" onClick={() => setRetry(retry+1)}>Try again</button></p> : <><div><h3 className="font-semibold mb-4">Activity timeline</h3>{data?.events?.length ? <ol className="border-l ml-2 space-y-5">{[...data.events].sort((a,b)=> Date.parse(b.createdAt)-Date.parse(a.createdAt)).map((e:any)=><li key={e.id} className="pl-4 relative"><span className="absolute w-2 h-2 rounded-full bg-acad-green -left-1 top-1.5" /><p className="font-medium capitalize">{e.action.replaceAll("_"," ")}</p><time dateTime={e.createdAt} className="text-xs text-gray-500">{new Date(e.createdAt).toLocaleString()}</time>{e.note && <p className="text-gray-600 whitespace-pre-wrap break-words mt-2">{e.note}</p>}{e.files?.length > 0 && <p className="text-xs text-gray-500 mt-1">{e.files.length} attached file(s) · see shared files</p>}</li>)}</ol> : <p className="text-gray-500">No activity recorded yet.</p>}</div><div><h3 className="font-semibold mb-4">Shared files</h3><p className="text-xs text-gray-500 mb-3">Only files that pass the security scan can be downloaded.</p>{data?.files?.length ? data.files.map((f:any)=><div key={f.id} className="border rounded-lg p-3 mb-2 break-words">{f.status === "CLEAN" ? <a className="text-acad-green underline underline-offset-2" href={`/api/uploads/${f.id}/download`} target="_blank" rel="noreferrer">{f.name}<span className="sr-only"> (opens in a new tab)</span></a> : <span>{f.name}</span>}<p className="text-xs text-gray-500 mt-1">{f.status.replaceAll("_"," ")}</p></div>) : <p className="text-gray-500">No shared files yet.</p>}</div></>}
 </div>}</section>;
}
