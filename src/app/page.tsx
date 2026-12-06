"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import GigCard from "@/components/GigCard";
import Icon from "@/components/Icon";
import { CATEGORIES } from "@/lib/utils";

export default function Home() {
 const [gigs, setGigs] = useState<any[]>([]), [q, setQ] = useState("");
 const [status, setStatus] = useState("loading");
 const router = useRouter();
 function load() { setStatus("loading"); fetch("/api/gigs").then(r => { if (!r.ok) throw Error(); return r.json(); }).then(d => { setGigs(d.gigs || []); setStatus("ready"); }).catch(() => setStatus("error")); }
 useEffect(() => { load(); }, []);
 const topRated = [...gigs].sort((a,b) => (b.rating || 0) - (a.rating || 0)).slice(0,4);
 return <div>
  <section className="home-hero border-b border-[#dbe5de]">
   <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 lg:py-24 grid lg:grid-cols-[1.2fr_0.8fr] gap-12 lg:gap-20 items-center">
    <div><p className="eyebrow mb-6">A clearer path from question to understanding</p><h1 className="hero-title max-w-3xl">Expert support.<br />Meaningful <span className="text-acad-green">progress.</span></h1>
     <p className="text-gray-600 text-lg leading-relaxed max-w-lg mt-6">Find specialist guidance for your research, coursework and projects. Collaborate with clarity, from the first conversation to the final review.</p>
     <form className="mt-8 flex gap-2 bg-white rounded-xl p-2 border border-gray-200 shadow-sm max-w-xl" onSubmit={e => { e.preventDefault(); router.push(`/gigs?q=${encodeURIComponent(q)}`); }}>
      <Icon name="search" className="w-5 h-5 shrink-0 self-center ml-2 text-gray-400 hidden sm:block" /><label htmlFor="home-search" className="sr-only">Search academic services</label><input id="home-search" value={q} onChange={e => setQ(e.target.value)} placeholder="What do you need help with?" className="min-w-0 flex-1 px-2 text-sm bg-transparent rounded-lg" /><button className="btn-green !px-5 text-sm">Find an expert</button>
     </form><div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs mt-4 text-gray-500"><span>Explore:</span>{["Data analysis", "Project mentoring", "Research"].map(t => <Link key={t} href={`/gigs?q=${encodeURIComponent(t)}`} className="underline underline-offset-4 hover:text-acad-green">{t}</Link>)}</div>
     <Link href="/guide" className="inline-block mt-6 text-sm font-semibold text-acad-green underline underline-offset-4">Not sure where to start? Try Acad Guide</Link>
     <div className="flex items-center gap-2 mt-8 text-xs text-gray-600"><Icon name="shield" className="w-4 h-4 text-acad-green" /> Clear scope. Private collaboration. Tracked delivery.</div>
    </div>
    <div className="relative lg:pl-4" aria-label="How collaboration works on Acad">
     <div className="rounded-2xl bg-white border border-[#d4e1d9] shadow-xl shadow-green-950/5 overflow-hidden">
      <div className="p-6 border-b flex justify-between items-center"><span className="eyebrow">Your next step, simplified</span><Icon name="grid" className="w-5 h-5 text-acad-green" /></div>
      <div className="p-7"><div className="inline-flex p-3 bg-[#edf3ef] rounded-xl text-acad-green mb-5"><Icon name="book" className="w-7 h-7" /></div><h2 className="text-2xl font-semibold">Good work starts with<br />the right guidance.</h2><p className="text-sm leading-relaxed text-gray-500 mt-3">A dedicated space to agree on the details, exchange ideas and keep your project moving.</p>
       <div className="mt-6 space-y-4">{[["01","Find your specialist","Explore services across academic disciplines."],["02","Agree on the details","Discuss your goals and request a custom offer."],["03","Make progress together","Track delivery, feedback and revisions."]].map(([n,title,desc]) => <div key={n} className="flex gap-4"><span className="text-xs font-semibold text-acad-green pt-1">{n}</span><div><p className="text-sm font-semibold">{title}</p><p className="text-xs text-gray-500 mt-1">{desc}</p></div></div>)}</div>
      </div><div className="bg-[#f6f8f6] px-7 py-4 flex gap-2 items-center text-xs text-gray-600"><Icon name="check" className="w-4 h-4 text-acad-green" /> Built for responsible academic support</div>
     </div>
    </div>
   </div>
  </section>
  <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16">
   <div className="flex flex-wrap justify-between items-end gap-4 mb-8"><div><p className="eyebrow mb-2">Explore the marketplace</p><h2 className="text-3xl font-semibold">Specialist knowledge. Across disciplines.</h2></div><Link href="/gigs" className="inline-flex items-center gap-2 text-sm font-semibold text-acad-green">All services <Icon name="arrow" className="w-4 h-4" /></Link></div>
   <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">{CATEGORIES.map((c,i) => <Link key={c.name} href={`/gigs?category=${encodeURIComponent(c.name)}`} className="card p-5 sm:p-6 hover:border-acad-green transition group"><div className="flex justify-between items-center mb-6"><Icon name={["book","code","search","grid","chart","code","shield","book"][i]} className="w-6 h-6 text-acad-green" /><Icon name="arrow" className="w-4 h-4 text-gray-400 group-hover:text-acad-green" /></div><h3 className="font-semibold text-sm sm:text-base">{c.name}</h3><p className="text-xs leading-relaxed text-gray-500 mt-2">{c.subs.slice(0,2).join(" · ")}</p></Link>)}</div>
  </section>
  <section className="max-w-7xl mx-auto px-5 sm:px-8 pb-16"><div className="flex items-end justify-between gap-4 mb-8"><div><p className="eyebrow mb-2">Find your next collaborator</p><h2 className="text-3xl font-semibold">Explore expert services</h2></div><Link href="/gigs" className="text-sm font-semibold text-acad-green">View all services</Link></div>
   {status === "loading" ? <div role="status" className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5"><span className="sr-only">Loading services</span>{[1,2,3,4].map(n => <div key={n} className="card h-72 animate-pulse bg-gray-100" />)}</div> : status === "error" ? <div className="card p-8 text-center"><p>Services could not be loaded.</p><button onClick={load} className="btn-outline mt-4">Try again</button></div> : gigs.length ? <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">{topRated.map(g => <GigCard key={g.id} gig={g} />)}</div> : <div className="card p-10 text-center"><h3 className="text-lg font-semibold">New expertise is on the way</h3><p className="text-sm text-gray-500 mt-2">Have knowledge to share? Create your seller profile and introduce your services.</p><Link href="/register" className="btn-outline mt-5">Become a seller</Link></div>}
  </section>
  <section className="max-w-7xl mx-auto px-5 sm:px-8 pb-8"><div className="bg-acad-navy rounded-2xl text-white p-8 md:p-14 flex flex-col md:flex-row md:items-center justify-between gap-8"><div><p className="text-xs uppercase tracking-widest text-green-200 mb-4">Build your independent practice</p><h2 className="text-3xl md:text-4xl font-semibold">Your expertise deserves a wider audience.</h2><p className="mt-4 text-sm text-gray-300 max-w-xl leading-relaxed">Create focused services, connect with learners and manage your work in one professional workspace.</p></div><Link href="/register" className="bg-white text-acad-navy rounded-lg px-6 py-3.5 text-sm font-semibold shrink-0 self-start md:self-center">Start selling on Acad</Link></div></section>
 </div>;
}
