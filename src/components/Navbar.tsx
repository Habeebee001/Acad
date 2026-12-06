"use client";
import Icon from "./Icon";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";

export default function Navbar() {
  const [user, setUser] = useState<any>(null);
  const [q, setQ] = useState("");
  const [notifs, setNotifs] = useState<any[]>([]);
  const router = useRouter();
  const pathname = usePathname();

  const load = () => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setUser(d.user)).catch(() => setUser(null));
    fetch("/api/notifications").then((r) => r.json()).then((d) => setNotifs(d.notifications || [])).catch(() => {});
  };
  useEffect(() => { load(); window.addEventListener("acad:update", load); return () => window.removeEventListener("acad:update", load); }, [pathname]);

  const logout = async () => { await fetch("/api/auth/logout", { method: "POST" }); setUser(null); router.push("/"); router.refresh(); };
  const unread = notifs.filter((n) => !n.isRead).length;

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 min-h-20 py-4 flex flex-wrap items-center gap-3">
        <Link href="/" className="text-2xl font-extrabold tracking-tight text-acad-navy">Acad<span className="text-acad-green">.</span></Link>
        <form className="hidden xl:flex flex-1 max-w-sm ml-6" onSubmit={(e) => { e.preventDefault(); router.push(`/gigs?q=${encodeURIComponent(q)}`); }}>
          <input aria-label="Search services" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search academic services…" className="input !rounded-r-none" />
          <button className="bg-acad-navy text-white px-4 rounded-r-lg text-sm font-semibold">Search</button>
        </form>
        <nav className="ml-auto flex items-center gap-2 sm:gap-3 text-sm font-medium">
          <Link href="/gigs" className="hover:text-acad-green">Explore</Link>
          <Link href="/guide" className="text-acad-green font-semibold">Guide</Link>
          {user ? (
            <>
              <Link href="/inbox" className="relative p-2 hover:text-acad-green" title="Inbox" aria-label="Inbox"><Icon name="message" /></Link>
              <Link href="/orders" className="hidden sm:block hover:text-acad-green">Orders</Link>
              <Link href="/dashboard" className="hidden sm:block hover:text-acad-green">Dashboard</Link>
              <Link href="/notifications" className="relative p-2" aria-label={`Notifications: ${unread} unread`}><Icon name="bell" />{unread > 0 && <span className="text-xs">{unread}</span>}</Link>
              <details className="relative group">
                <summary aria-label="Open account menu" className="flex items-center gap-2 cursor-pointer list-none">
                  <span className="w-8 h-8 rounded-full bg-acad-green text-white flex items-center justify-center text-xs font-bold">{user.name?.[0] || "U"}</span>
                  {unread > 0 && <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center">{unread}</span>}
                </summary>
                <div className=" absolute right-0 mt-2 w-56 card p-2 z-50">
                  <div className="px-3 py-2 border-b"><div className="font-semibold">{user.name}</div><div className="text-xs text-gray-500 break-words">{user.role} · {user.email}</div><div className="text-xs text-acad-green font-semibold mt-1">Wallet: ${Number(user.balance).toFixed(2)}</div></div>
                  <Link href="/account-security" className="block px-3 py-2 hover:bg-gray-50 rounded">Account security</Link>
                  {user.role !== "BUYER" && <Link href="/seller" className="block px-3 py-2 hover:bg-gray-50 rounded">Seller workspace</Link>}
                  <Link href="/profile" className="block px-3 py-2 hover:bg-gray-50 rounded">Profile</Link>
                  <Link href="/orders" className="block px-3 py-2 hover:bg-gray-50 rounded">Orders</Link>
                  <Link href="/notifications" className="block px-3 py-2 hover:bg-gray-50 rounded">Notifications</Link>
                  <Link href="/dashboard" className="block px-3 py-2 hover:bg-gray-50 rounded">Dashboard</Link>
                  <Link href="/inbox" className="block px-3 py-2 hover:bg-gray-50 rounded">Inbox</Link>
                  {user.role === "ADMIN" && <Link href="/admin" className="block px-3 py-2 hover:bg-gray-50 rounded">Admin Panel</Link>}
                  <button onClick={logout} className="w-full text-left px-3 py-2 hover:bg-gray-50 rounded text-red-600">Logout</button>
                </div>
              </details>
            </>
          ) : (
            <>
              <Link href="/login" className="hover:text-acad-green">Log in</Link>
              <Link href="/register" className="btn-green !py-2 !px-4">Join Acad</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
