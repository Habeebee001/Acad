"use client";
import { useEffect, useState } from "react";
import SellerProfileEditor from "@/components/SellerProfileEditor";
import { fmtDate } from "@/lib/utils";

export default function Profile() {
  const [user, setUser] = useState<any>(null);
  const [form, setForm] = useState({ name: "", bio: "", country: "", languages: "", skills: "" });
  const [msg, setMsg] = useState("");
  const [favs, setFavs] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => { setUser(d.user); if (d.user) setForm({ name: d.user.name, bio: d.user.bio || "", country: d.user.country || "", languages: (d.user.languages || []).join(", "), skills: (d.user.skills || []).join(", ") }); });
    fetch("/api/favorites").then((r) => r.json()).then((d) => setFavs(d.gigs || []));
  }, []);

  const save = async () => {
    const r = await fetch("/api/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, languages: form.languages.split(",").map((s) => s.trim()), skills: form.skills.split(",").map((s) => s.trim()) }) });
    const d = await r.json(); setMsg(r.ok ? " Profile saved!" : d.error); if (r.ok) setUser(d.user);
  };
  const becomeSeller = async () => {
    const r = await fetch("/api/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "SELLER" }) });
    const d = await r.json(); if (r.ok) { setUser(d.user); setMsg("Your seller account is ready. Complete your public profile below."); } else setMsg(d.error || "Unable to update account");
  };

  if (!user) return <div className="max-w-3xl mx-auto px-4 py-20 text-center text-gray-500">Loading… <a href="/login" className="text-acad-green font-semibold">Log in</a></div>;
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-extrabold">Profile</h1>
      {msg && <div role="status" className="mt-4 bg-green-50 rounded-lg p-3 text-sm">{msg}</div>}
      <div className="card p-6 mt-6 space-y-4">
        <div className="flex items-center gap-4"><span className="w-16 h-16 rounded-full bg-acad-green text-white flex items-center justify-center text-2xl font-bold">{user.name?.[0]}</span><div><b className="text-lg">{user.name}</b><div className="text-sm text-gray-500">{user.email} · {user.role} · {user.sellerLevel}</div><div className="text-sm"> {user.rating || "New"} ({user.ratingCount || 0}) · Member since {fmtDate(user.memberSince)}</div></div></div>
        <div><label className="label">Display name</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div><label className="label">Bio</label><textarea className="input" rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Tell buyers about your expertise…" /></div>
        <div className="grid md:grid-cols-3 gap-4">
          <div><label className="label">Country</label><input className="input" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></div>
          <div><label className="label">Languages</label><input className="input" value={form.languages} onChange={(e) => setForm({ ...form, languages: e.target.value })} placeholder="English, French" /></div>
          <div><label className="label">Skills</label><input className="input" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} placeholder="React, Thesis Writing" /></div>
        </div>
        <div className="flex gap-3"><button onClick={save} className="btn-green">Save profile</button>{user.role === "BUYER" && <button onClick={becomeSeller} className="btn-outline"> Switch to Seller</button>}</div>
      </div>
      {user.role !== "BUYER" && <SellerProfileEditor key={user.id} user={user} />}
      {favs.length > 0 && <div className="card p-6 mt-6"><h2 className="font-bold mb-3"> Favorites</h2>{favs.map((g: any) => <a key={g.id} href={`/gigs/${g.id}`} className="block py-2 border-b last:border-0 text-sm hover:text-acad-green">{g.title}</a>)}</div>}
    </div>
  );
}
