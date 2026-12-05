"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORIES, DISCIPLINES, INSTITUTION_TYPES } from "@/lib/utils";

export default function CreateGig() {
  const router = useRouter();
  const [progress, setProgress] = useState<any>(null);
  useEffect(() => { fetch("/api/seller/progress").then(r => r.json()).then(setProgress); }, []);
  const [form, setForm] = useState({ title: "", category: "Assignments", subcategory: "", discipline: "Computer Science", institutionType: "University", description: "", tags: "", image: "", requirements: "" });
  const [pkgs, setPkgs] = useState([
    { name: "Basic", price: 50, deliveryDays: 5, revisions: 1, features: "" },
    { name: "Standard", price: 120, deliveryDays: 10, revisions: 2, features: "" },
    { name: "Premium", price: 250, deliveryDays: 20, revisions: 4, features: "" },
  ]);
  const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const set = (k: string, v: string) => setForm({ ...form, [k]: v });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    const body = {
      ...form, tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      images: form.image ? [form.image] : [],
      packages: pkgs.map((p) => ({ ...p, features: p.features.split(",").map((f) => f.trim()).filter(Boolean) })),
      extras: [], faqs: [],
    };
    const r = await fetch("/api/gigs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json();
    if (!r.ok) return setErr(d.error || "Failed to create gig");
    setOk("✅ Gig published! Redirecting…"); setTimeout(() => router.push(`/gigs/${d.gig.id}`), 1000);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-extrabold">Create a new gig</h1>
      <p className="text-gray-500 mt-1">Describe your service, set 3 packages, publish and start receiving orders.</p>
      {progress?.level && <div className="card p-4 mt-5 text-sm"><b>{progress.level.name}</b> · {progress.gigCount}/{progress.level.gigLimit} gigs used · {progress.availableSlots} slots available. <a className="text-acad-green underline" href="/seller">Manage gigs and level progress</a></div>}
      {err && <div className="mt-4 bg-red-50 text-red-700 rounded-lg p-3 text-sm">{err}</div>}
      {ok && <div className="mt-4 bg-green-50 text-green-700 rounded-lg p-3 text-sm">{ok}</div>}
      <form onSubmit={submit} className="card p-6 mt-6 space-y-5">
        <div><label className="label">Gig title</label><input className="input" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="I will write your thesis / build your final year project…" required /></div>
        <div className="grid md:grid-cols-3 gap-4">
          <div><label className="label">Category</label><select className="input" value={form.category} onChange={(e) => set("category", e.target.value)}>{CATEGORIES.map((c) => <option key={c.name}>{c.name}</option>)}</select></div>
          <div><label className="label">Subcategory</label><input className="input" value={form.subcategory} onChange={(e) => set("subcategory", e.target.value)} placeholder="e.g. Final Year Projects" /></div>
          <div><label className="label">Discipline</label><select className="input" value={form.discipline} onChange={(e) => set("discipline", e.target.value)}>{DISCIPLINES.map((d) => <option key={d}>{d}</option>)}</select></div>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div><label className="label">Institution type</label><select className="input" value={form.institutionType} onChange={(e) => set("institutionType", e.target.value)}>{INSTITUTION_TYPES.map((d) => <option key={d}>{d}</option>)}</select></div>
          <div><label className="label">Cover image URL (optional)</label><input className="input" value={form.image} onChange={(e) => set("image", e.target.value)} placeholder="https://…" /></div>
        </div>
        <div><label className="label">Description</label><textarea className="input" rows={5} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="What do you deliver? What's included? Your experience?" required /></div>
        <div><label className="label">Tags (comma separated)</label><input className="input" value={form.tags} onChange={(e) => set("tags", e.target.value)} placeholder="thesis, research, python" /></div>
        <div><label className="label">Requirements from buyer</label><textarea className="input" rows={2} value={form.requirements} onChange={(e) => set("requirements", e.target.value)} placeholder="What should the buyer send you?" /></div>
        <div>
          <div className="label">Packages (Basic / Standard / Premium)</div>
          <div className="grid md:grid-cols-3 gap-4">
            {pkgs.map((p, i) => (
              <div key={i} className="border rounded-lg p-4 space-y-2">
                <b>{p.name}</b>
                <input type="number" className="input" placeholder="Price $" value={p.price} onChange={(e) => setPkgs(pkgs.map((x, j) => j === i ? { ...x, price: Number(e.target.value) } : x))} />
                <input type="number" className="input" placeholder="Delivery days" value={p.deliveryDays} onChange={(e) => setPkgs(pkgs.map((x, j) => j === i ? { ...x, deliveryDays: Number(e.target.value) } : x))} />
                <input type="number" className="input" placeholder="Revisions" value={p.revisions} onChange={(e) => setPkgs(pkgs.map((x, j) => j === i ? { ...x, revisions: Number(e.target.value) } : x))} />
                <input className="input" placeholder="Features (comma separated)" value={p.features} onChange={(e) => setPkgs(pkgs.map((x, j) => j === i ? { ...x, features: e.target.value } : x))} />
              </div>
            ))}
          </div>
        </div>
        <button disabled={!progress?.level || progress.availableSlots === 0} className="btn-green w-full disabled:opacity-40">{progress?.availableSlots === 0 ? "Gig limit reached" : "Publish gig"}</button>
      </form>
    </div>
  );
}
