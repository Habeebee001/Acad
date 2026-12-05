"use client";
import { useEffect, useState } from "react";
import SellerProgress from "@/components/SellerProgress";
import WalletActions from "@/components/WalletActions";
import Link from "next/link";
import { money, fmtDate, ORDER_STATUS_LABEL } from "@/lib/utils";

export default function Dashboard() {
  const [user, setUser] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [gigs, setGigs] = useState<any[]>([]);
  const [topup, setTopup] = useState("50");
  const [msg, setMsg] = useState("");

  const load = () => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setUser(d.user));
    fetch("/api/orders").then((r) => r.json()).then((d) => setOrders(d.orders || []));
    fetch("/api/wallet").then((r) => r.json()).then((d) => setWallet(d));
  };
  useEffect(load, []);

  const doTopup = async () => {
    const r = await fetch("/api/wallet", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount: Number(topup) }) });
    const d = await r.json();
    setMsg(r.ok ? `✅ Topped up! New balance: $${d.balance}` : d.error); load();
  };

  if (!user) return <div className="max-w-7xl mx-auto px-4 py-20 text-center text-gray-500">Loading dashboard… <a href="/login" className="text-acad-green font-semibold">Log in</a></div>;
  const isSeller = user.role === "SELLER" || user.role === "ADMIN";
  const active = orders.filter((o) => ["QUEUED", "IN_PROGRESS", "DELIVERED", "REVISION_REQUESTED", "LATE"].includes(o.status));
  const completed = orders.filter((o) => o.status === "COMPLETED");

  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <div className="flex flex-wrap items-center gap-4">
        <div><h1 className="text-3xl font-extrabold">Hello, {user.name} 👋</h1><p className="text-gray-500">{user.role} · {user.sellerLevel || ""} · Member since {fmtDate(user.memberSince)}</p></div>
        <div className="ml-auto flex gap-2">
          <Link href="/inbox" className="btn-outline">💬 Inbox</Link>
          <Link href="/orders" className="btn-outline">📦 Orders</Link>
          {isSeller && <Link href="/gigs/new" className="btn-green">+ Create gig</Link>}
        </div>
      </div>

      {isSeller && <SellerProgress />}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
        <div className="card p-5"><div className="text-sm text-gray-500">Wallet balance</div><div className="text-3xl font-extrabold mt-1">{money(user.balance)}</div><div className="text-xs text-gray-400 mt-1">Available account credit</div></div>
        <div className="card p-5"><div className="text-sm text-gray-500">Active orders</div><div className="text-3xl font-extrabold mt-1">{active.length}</div></div>
        <div className="card p-5"><div className="text-sm text-gray-500">Completed</div><div className="text-3xl font-extrabold mt-1">{completed.length}</div></div>
        {isSeller ? <><div className="card p-5"><div className="text-sm text-gray-500">Total earnings</div><div className="text-3xl font-extrabold mt-1 text-acad-green">{money(user.earnings)}</div></div><div className="card p-5"><div className="text-sm text-gray-500">Pending clearance (14d)</div><div className="text-3xl font-extrabold mt-1">{money(user.pendingClearance)}</div></div></> : <div className="card p-5"><div className="text-sm text-gray-500">Rating</div><div className="text-3xl font-extrabold mt-1">⭐ {user.rating || "—"}</div></div>}
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mt-8">
        <div className="card p-6">
          <h2 className="font-bold mb-3">💰 Wallet</h2>
          <WalletActions onUpdate={load} />
          <div className="mt-4 space-y-2 max-h-64 overflow-auto">
            {(wallet?.transactions || []).map((t: any) => (
              <div key={t.id} className="flex justify-between text-sm border-b py-2"><div><div>{t.description}</div><div className="text-xs text-gray-400">{fmtDate(t.createdAt)} · {t.type}</div></div><b className={t.amount >= 0 ? "text-acad-green" : "text-red-500"}>{t.amount >= 0 ? "+" : ""}{money(t.amount)}</b></div>
            ))}
          </div>
        </div>

        <div className="card p-6 lg:col-span-2">
          <div className="flex items-center justify-between"><h2 className="font-bold">{isSeller ? "📥 Orders received" : "📤 Orders placed"}</h2><Link href="/orders" className="text-acad-green text-sm font-semibold">View all →</Link></div>
          {orders.length === 0 ? <p className="text-gray-500 text-sm mt-4">No orders yet. <Link href="/gigs" className="text-acad-green font-semibold">Browse gigs</Link> to get started.</p> : (
            <div className="mt-4 space-y-3">
              {orders.slice(0, 5).map((o: any) => (
                <Link key={o.id} href="/orders" className="flex items-center gap-3 border rounded-lg p-3 hover:bg-gray-50">
                  <div className="flex-1"><div className="font-semibold text-sm line-clamp-2">{o.gig?.title || "Order"}</div><div className="text-xs text-gray-500">{o.packageName} · Due {fmtDate(o.dueDate)} · {money(o.total)}</div></div>
                  <span className="badge bg-green-50 text-acad-green">{ORDER_STATUS_LABEL[o.status] || o.status}</span>
                </Link>
              ))}
            </div>
          )}
          {isSeller && (
            <div className="mt-6">
              <h3 className="font-bold text-sm mb-2">Seller tips</h3>
              <ul className="text-sm text-gray-600 list-disc ml-5 space-y-1"><li>Respond promptly to help buyers make informed decisions.</li><li>Deliver on time and communicate delays early.</li><li>Ask buyers for reviews after completion.</li><li>Earnings become eligible for clearance after 14 days.</li></ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
