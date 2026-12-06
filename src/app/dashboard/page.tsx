"use client";
import { useEffect, useState } from "react";
import SellerProgress from "@/components/SellerProgress";
import WalletActions from "@/components/WalletActions";
import OrderDeadline from "@/components/OrderDeadline";
import Icon from "@/components/Icon";
import Link from "next/link";
import { money, fmtDate, ORDER_STATUS_LABEL } from "@/lib/utils";
import { isActiveOrder, needsAction, nextStep, sortWorkspaceOrders } from "@/lib/order-workspace";

export default function Dashboard() {
 const [user,setUser] = useState<any>(null), [orders,setOrders] = useState<any[]>([]), [wallet,setWallet] = useState<any>(null), [status,setStatus] = useState("loading");
 async function load() {
  try {
   const auth = await fetch("/api/auth/me"); if (!auth.ok) throw Error(); const session = await auth.json();
   if (!session.user) { setUser(null); setStatus("guest"); return; }
   const [o,w] = await Promise.all([fetch("/api/orders"),fetch("/api/wallet")]); if (!o.ok || !w.ok) throw Error();
   const [od,wd] = await Promise.all([o.json(),w.json()]); setUser(session.user); setOrders(od.orders || []); setWallet(wd); setStatus("ready");
  } catch { setStatus("error"); }
 }
 useEffect(() => { load(); }, []);
 if (status === "loading") return <p role="status" className="text-center py-24 text-gray-500">Loading your workspace…</p>;
 if (status === "guest") return <div className="max-w-xl mx-auto card p-10 my-16 text-center"><h1 className="text-2xl font-semibold">Your workspace awaits</h1><p className="text-gray-500 mt-3">Sign in to manage your orders and account.</p><Link href="/login" className="btn-green mt-6">Log in</Link></div>;
 if (status === "error") return <div role="alert" className="text-center py-24"><p>Your workspace could not be loaded.</p><button onClick={load} className="btn-outline mt-4">Try again</button></div>;
 const seller = user.role !== "BUYER", active = orders.filter(isActiveOrder), attention = orders.filter(o => needsAction(o,user.id));
 const priority = sortWorkspaceOrders(active,user.id).slice(0,5);
 return <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12">
  <div className="flex flex-wrap justify-between items-end gap-5"><div><p className="eyebrow mb-3">Your workspace</p><h1 className="text-3xl sm:text-4xl font-semibold">Welcome back, {user.name.split(" ")[0]}.</h1><p className="text-sm text-gray-500 mt-3">{attention.length ? `${attention.length} ${attention.length === 1 ? "order needs" : "orders need"} your attention.` : "You’re up to date. Here’s an overview of your work."}</p></div><div className="flex gap-2"><Link href="/inbox" className="btn-outline text-sm"><Icon name="message" className="w-4 h-4" />Inbox</Link><Link href={seller ? "/seller" : "/gigs"} className="btn-green text-sm">{seller ? "Seller workspace" : "Explore services"}</Link></div></div>
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-9">{[{label:"Active orders",value:active.length,detail:"Across your current projects"},{label:"Needs your attention",value:attention.length,detail:"Review or action required"},{label:"Wallet balance",value:money(wallet?.balance ?? user.balance),detail:"Available account credit · USD"},{label:seller ? "Total earnings" : "Completed orders",value:seller ? money(user.earnings) : orders.filter(o=>o.status === "COMPLETED").length,detail:seller ? "Before pending clearance is available" : "Your completed collaborations"}].map(s=><div key={s.label} className="card p-5 sm:p-6"><p className="text-xs text-gray-500 font-medium">{s.label}</p><p className="text-3xl font-semibold tracking-tight mt-3">{s.value}</p><p className="text-xs leading-relaxed text-gray-500 mt-2">{s.detail}</p></div>)}</div>
  <div className="grid lg:grid-cols-[1fr_340px] gap-6 mt-8 items-start"><section className="card overflow-hidden"><div className="p-6 border-b flex justify-between items-center gap-4"><div><h2 className="font-semibold text-xl">Work in focus</h2><p className="text-xs text-gray-500 mt-1">Prioritized by next action, then deadline</p></div><Link href="/orders" className="text-acad-green font-semibold text-sm">All orders</Link></div>
   {priority.length ? <div className="divide-y">{priority.map(o=><Link key={o.id} href={`/orders#order-${o.id}`} className="block p-6 hover:bg-gray-50 transition"><div className="flex flex-wrap items-center gap-2 mb-3"><span className="badge bg-gray-100 text-gray-600">{ORDER_STATUS_LABEL[o.status] || o.status}</span>{needsAction(o,user.id) && <span className="text-xs font-semibold text-amber-800">Action needed</span>}</div><h3 className="font-semibold">{o.gig?.title || o.packageName}</h3><p className="text-sm text-gray-500 mt-2 mb-4">{nextStep(o,user.id)}</p><div className="flex justify-between gap-4 items-end"><OrderDeadline order={o} /><span className="text-sm font-semibold text-acad-green">Open order →</span></div></Link>)}</div> : <div className="p-10 text-center"><Icon name="check" className="w-8 h-8 text-acad-green mx-auto mb-4" /><h3 className="font-semibold">No active orders</h3><p className="text-sm text-gray-500 mt-2">When a project starts, its next steps will appear here.</p><Link href={seller ? "/seller" : "/gigs"} className="btn-outline mt-5 text-sm">{seller ? "Manage your services" : "Find a specialist"}</Link></div>}
   <div className="border-t p-4 text-xs text-gray-500 bg-gray-50">Deadlines are displayed in your local timezone: {Intl.DateTimeFormat().resolvedOptions().timeZone}.</div>
  </section><aside className="space-y-6"><section className="card p-6"><p className="eyebrow mb-3">Quick access</p><div className="divide-y">{[["/orders","Orders & deliveries"],["/inbox","Messages & custom offers"],["/profile","Your profile"],["/account-security","Account security"]].map(([url,title])=><Link key={url} href={url} className="flex justify-between items-center py-3 text-sm font-medium">{title}<Icon name="arrow" className="w-4 h-4 text-gray-400" /></Link>)}</div></section><section className="card p-6"><h2 className="font-semibold text-lg mb-4">Account wallet</h2><WalletActions onUpdate={load} />{seller && <p className="text-xs text-gray-500 mt-4">Pending clearance: {money(user.pendingClearance)}. Standard clearance is 14 days.</p>}<details className="mt-5 border-t pt-4"><summary className="text-sm font-semibold cursor-pointer">Recent transactions</summary><div className="max-h-72 overflow-auto mt-3">{wallet?.transactions?.length ? wallet.transactions.slice(0,10).map((t:any)=><div key={t.id} className="border-b py-3 text-xs flex gap-3 justify-between"><div><p>{t.description}</p><p className="mt-1 text-gray-500">{fmtDate(t.createdAt)}</p></div><b className="shrink-0">{money(t.amount)}</b></div>) : <p className="text-xs text-gray-500">No transactions yet.</p>}</div></details></section></aside></div>
  {seller && <SellerProgress />}
 </div>;
}
