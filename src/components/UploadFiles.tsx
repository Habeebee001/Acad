"use client";
import { useEffect, useState } from "react";
export default function UploadFiles({ onChange }: { onChange: (ids: string[]) => void }) {
  const [files, setFiles] = useState<any[]>([]), [selected, setSelected] = useState<string[]>([]), [message, setMessage] = useState("");
  const load = () => { fetch("/api/uploads").then(r => r.json()).then(d => setFiles(d.files || [])).catch(() => {}); };
  useEffect(() => { load(); const timer = setInterval(load, 10000); return () => clearInterval(timer); }, []);
  const upload = async (file?: File) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return setMessage("Maximum file size is 10 MB.");
    setMessage("Preparing private upload…");
    try {
      let r = await fetch("/api/uploads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, mime: file.type || "application/octet-stream" }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error);
      r = await fetch(d.url, { method: "PUT", headers: d.requiredHeaders, body: file }); if (!r.ok) throw Error("Storage upload failed. Check storage CORS settings.");
      r = await fetch(`/api/uploads/${d.id}/complete`, { method: "POST" }); const done = await r.json(); if (!r.ok) throw Error(done.error);
      setMessage(done.message); load();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Upload failed"); }
  };
  return <div className="border rounded-lg p-3 text-sm space-y-2"><label className="font-semibold block">Private attachments (10 MB maximum)</label><input type="file" accept=".pdf,.txt,.png,.jpg,.jpeg,.docx,.xlsx,.zip" onChange={e => upload(e.target.files?.[0])} /><p className="text-xs text-gray-500">Files must pass a security scan before they can be attached.</p>{message && <p role="status">{message}</p>}<div className="max-h-40 overflow-auto">{files.map(file => <label key={file.id} className="flex gap-2 py-1"><input type="checkbox" disabled={file.status !== "CLEAN"} checked={selected.includes(file.id)} onChange={() => { const ids = selected.includes(file.id) ? selected.filter(x => x !== file.id) : [...selected, file.id]; setSelected(ids); onChange(ids); }} /><span>{file.name} <span className="text-xs text-gray-500">{file.status}</span></span></label>)}</div></div>;
}
