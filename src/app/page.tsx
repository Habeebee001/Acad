"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import GigCard from "@/components/GigCard";
import { CATEGORIES } from "@/lib/utils";

export default function Home() {
  const [gigs, setGigs] = useState<any[]>([]);
  const [q, setQ] = useState("");
  useEffect(() => { fetch("/api/gigs").then((r) => r.json()).then((d) => setGigs(d.gigs || [])); }, []);
  const topRated = [...gigs].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 8);

  return (
    <div>
      {/* Hero */}
      <section className="bg-acad-navy text-white">
        <div className="max-w-7xl mx-auto px-4 py-16 md:py-24">
          <h1 className="text-4xl md:text-6xl font-extrabold leading-tight max-w-3xl">Find expert guidance for your assignments & projects.</h1>
          <p className="mt-4 text-lg text-gray-300 max-w-2xl">Acad connects buyers with academic service providers — browse gigs, message sellers, order with escrow protection, receive delivery, request revisions, and track every step.</p>
          <form className="mt-8 flex max-w-xl" onSubmit={(e) => { e.preventDefault(); window.location.href = `/gigs?q=${encodeURIComponent(q)}`; }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Try “final year project” or “thesis”…" className="flex-1 rounded-l-lg px-4 py-3 text-gray-900" />
            <button className="btn-green !rounded-l-none">Search</button>
          </form>
          <div className="mt-6 flex flex-wrap gap-2 text-sm">
            <span className="text-gray-400">Popular:</span>
            {["Final Year Project", "Thesis", "Essay", "MATLAB", "Business Plan"].map((t) => (
              <Link key={t} href={`/gigs?q=${encodeURIComponent(t)}`} className="border border-white/30 rounded-full px-3 py-1 hover:bg-white/10">{t}</Link>
            ))}
          </div>
          <div className="mt-10 grid grid-cols-3 gap-4 max-w-lg text-center">
            <div><div className="text-2xl font-extrabold text-acad-green">🔒 Escrow</div><div className="text-xs text-gray-400">Money held until delivery</div></div>
            <div><div className="text-2xl font-extrabold text-acad-green">📚 Support</div><div className="text-xs text-gray-400">Institution-focused services</div></div>
            <div><div className="text-2xl font-extrabold text-acad-green">⚖️ Disputes</div><div className="text-xs text-gray-400">Resolution Center</div></div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="max-w-7xl mx-auto px-4 py-12">
        <h2 className="text-2xl font-bold mb-6">Browse by category</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {CATEGORIES.map((c) => (
            <Link key={c.name} href={`/gigs?category=${encodeURIComponent(c.name)}`} className="card p-5 hover:shadow-md transition">
              <div className="text-3xl mb-2">{c.icon}</div><div className="font-bold">{c.name}</div>
              <div className="text-xs text-gray-500 mt-1">{c.subs.slice(0, 3).join(" · ")}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-white border-y">
        <div className="max-w-7xl mx-auto px-4 py-12">
          <h2 className="text-2xl font-bold mb-8 text-center">How Acad works</h2>
          <div className="grid md:grid-cols-4 gap-6 text-center">
            {[
              ["1", "🔍 Browse & Contact", "Find a gig, chat with the seller, check reviews and packages."],
              ["2", "💳 Order & Escrow", "Pay into escrow. Money is held safely by Acad — seller only gets paid after delivery."],
              ["3", "📦 Delivery & Revisions", "Seller delivers files. Request revisions within your package limit until satisfied."],
              ["4", "✅ Complete & Review", "Accept delivery → funds released (minus 20% fee) → leave a review. Auto-completes in 3 days."],
            ].map(([n, t, d]) => (
              <div key={n} className="card p-6"><div className="w-10 h-10 mx-auto rounded-full bg-acad-green text-white font-bold flex items-center justify-center">{n}</div><h3 className="font-bold mt-3">{t}</h3><p className="text-sm text-gray-500 mt-1">{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* Top gigs */}
      <section className="max-w-7xl mx-auto px-4 py-12">
        <div className="flex items-center justify-between mb-6"><h2 className="text-2xl font-bold">Top rated services</h2><Link href="/gigs" className="text-acad-green font-semibold text-sm">View all →</Link></div>
        {gigs.length === 0 ? <p className="text-gray-500">Loading gigs…</p> : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">{topRated.map((g) => <GigCard key={g.id} gig={g} />)}</div>
        )}
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-4 pb-16">
        <div className="bg-acad-green rounded-2xl text-white p-10 text-center">
          <h2 className="text-3xl font-extrabold">Are you a freelancer or expert?</h2>
          <p className="mt-2 opacity-90">Create a gig, set your packages, deliver work and earn — with escrow protection and 14-day clearance.</p>
          <Link href="/register" className="inline-block mt-6 bg-white text-acad-navy font-bold px-8 py-3 rounded-lg">Start selling on Acad</Link>
        </div>
      </section>
    </div>
  );
}
