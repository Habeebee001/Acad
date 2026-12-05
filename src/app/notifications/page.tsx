"use client";
import { useEffect, useState } from "react";
export default function Notifications() {
  const [items, setItems] = useState<any[]>([]);
  const load = () => { fetch("/api/notifications").then(r => r.json()).then(d => setItems(d.notifications || [])); };
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, []);
  return <div className="max-w-3xl mx-auto px-4 py-12"><h1 className="text-3xl font-bold">Notifications</h1><button className="btn-outline my-5" onClick={async () => { await fetch("/api/notifications", { method: "PATCH" }); load(); }}>Mark all read</button><div className="card divide-y">{items.length === 0 && <p className="p-6">No notifications yet.</p>}{items.map(n => <a className={`block p-5 ${n.isRead ? "" : "bg-green-50"}`} key={n.id} href={n.link}><b>{n.title}</b><p className="text-sm text-gray-600">{n.body}</p><time className="text-xs text-gray-400">{new Date(n.createdAt).toLocaleString()}</time></a>)}</div></div>;
}
