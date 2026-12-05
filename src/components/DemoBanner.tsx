"use client";
import { useEffect, useState } from "react";
export default function DemoBanner() {
  const [demo, setDemo] = useState(false);
  useEffect(() => { fetch("/api/config").then(r => r.json()).then(d => setDemo(d.demo)).catch(() => {}); }, []);
  if (!demo) return null;
  return <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-xs text-center px-4 py-2">Acad demo · Wallet credits are simulated and have no cash value. Live payments and payouts are disabled.</div>;
}
