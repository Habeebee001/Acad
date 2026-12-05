"use client";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import GigCard from "@/components/GigCard";
import { CATEGORIES, DISCIPLINES } from "@/lib/utils";

function BrowseInner() {
  const sp = useSearchParams();
  const [gigs, setGigs] = useState<any[]>([]);
  const [q, setQ] = useState(sp.get("q") || "");
  const [category, setCategory] = useState(sp.get("category") || "");
  const [discipline, setDiscipline] = useState("");
  const [sort, setSort] = useState("recommended");
  const [maxPrice, setMaxPrice] = useState("");

  const load = () => {
    const p = new URLSearchParams({ q, category, discipline, sort, maxPrice });
    fetch(`/api/gigs?${p}`).then((r) => r.json()).then((d) => setGigs(d.gigs || []));
  };
  useEffect(load, [category, discipline, sort, maxPrice]);
  useEffect(() => { setQ(sp.get("q") || ""); }, [sp]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-extrabold">{category || "Browse services"}</h1>
      <p className="text-gray-500 mt-1">{gigs.length} services available · escrow-protected · verified sellers</p>
      <div className="card p-4 mt-6 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[200px]"><label className="label">Search</label><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search gigs…" /></div>
        <div><label className="label">Category</label><select className="input" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c.name}>{c.name}</option>)}</select></div>
        <div><label className="label">Discipline</label><select className="input" value={discipline} onChange={(e) => setDiscipline(e.target.value)}><option value="">All disciplines</option>{DISCIPLINES.map((d) => <option key={d}>{d}</option>)}</select></div>
        <div><label className="label">Max starting price</label><input type="number" className="input w-32" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="e.g. 100" /></div>
        <div><label className="label">Sort by</label><select className="input" value={sort} onChange={(e) => setSort(e.target.value)}><option value="recommended">Recommended</option><option value="rating">Best rating</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="newest">Newest</option></select></div>
        <button onClick={load} className="btn-green">Apply</button>
      </div>
      {gigs.length === 0 ? <div className="text-center py-20 text-gray-500">No gigs match your filters. Try clearing filters or <a href="/gigs/new" className="text-acad-green font-semibold">create the first gig</a>.</div> : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-8">{gigs.map((g) => <GigCard key={g.id} gig={g} />)}</div>
      )}
    </div>
  );
}
export default function Browse() { return <Suspense><BrowseInner /></Suspense>; }
