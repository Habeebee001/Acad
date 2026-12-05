"use client";
import { useEffect, useState } from "react";
export default function WalletActions({ onUpdate }: { onUpdate: () => void }) {
  const [config, setConfig] = useState<any>({}), [amount, setAmount] = useState(50), [country, setCountry] = useState(""), [message, setMessage] = useState("");
  useEffect(() => { fetch("/api/config").then(r => r.json()).then(setConfig); }, []);
  async function action(path: string, body: any) {
    setMessage("Processing…");
    try { const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const d = await r.json(); if (d.url) { window.location.assign(d.url); return; } setMessage(d.message || d.error || (r.ok ? "Done" : "Request failed")); onUpdate(); }
    catch { setMessage("Unable to connect. Please try again."); }
  }
  return <div className="space-y-3"><label className="label">Amount (USD)</label><input className="input" type="number" min={5} max={10000} value={amount} onChange={e => setAmount(Number(e.target.value))} /><button className="btn-green w-full" onClick={() => action(config.demo ? "/api/wallet" : "/api/payments/initialize", { amount, requestId: crypto.randomUUID() })}>{config.demo ? "Add demo credit" : "Secure checkout"}</button><p className="text-xs text-gray-500">{config.demo ? "Demo credits have no cash value." : "Credit is added only after payment-provider verification."}</p><details className="border-t pt-3"><summary className="font-semibold cursor-pointer">Seller withdrawals</summary><p className="text-xs text-gray-500 my-2">Only cleared earnings are eligible. Provider availability depends on your country. Connected-account transfers require admin approval.</p><input className="input mb-2" value={country} onChange={e => setCountry(e.target.value.toUpperCase())} placeholder="Two-letter country code" maxLength={2} /><button className="btn-outline w-full mb-2" onClick={() => action("/api/payments/connect", { country })}>Set up payout account</button><button className="btn-outline w-full" onClick={() => action("/api/withdrawals", { amount, requestId: crypto.randomUUID() })}>Request withdrawal</button></details><p role="status" className="text-sm">{message}</p></div>;
}
