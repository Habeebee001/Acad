"use client";
import { useState } from "react";
export default function ReportButton({ targetId, targetType }: { targetId: string; targetType: "gig" | "user" | "message" }) {
  const [open, setOpen] = useState(false), [reason, setReason] = useState(""), [message, setMessage] = useState("");
  return <div className="text-sm mt-3"><button onClick={() => setOpen(!open)} className="text-gray-500 underline">Report {targetType}</button>{open && <div className="space-y-2 mt-2"><textarea className="input" value={reason} onChange={e => setReason(e.target.value)} placeholder="Explain the concern (minimum 10 characters)" /><button className="btn-outline" onClick={async () => { const r = await fetch("/api/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetId, targetType, reason }) }); const d = await r.json(); setMessage(d.message || d.error); }}>Submit report</button><p role="status">{message}</p></div>}</div>;
}
