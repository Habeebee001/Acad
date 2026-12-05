"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function Register() {
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [role, setRole] = useState("BUYER"); const [err, setErr] = useState(""); const [done, setDone] = useState("");
  const router = useRouter();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    const r = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, password, role }) });
    const d = await r.json();
    if (!r.ok) return setErr(d.error || "Registration failed");
    setDone(`Welcome, ${d.user.name}! Check your email to verify your account.`);
    setTimeout(() => { router.push("/dashboard"); router.refresh(); }, 1500);
  };
  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="card p-8">
        <h1 className="text-2xl font-extrabold">Join Acad</h1>
        <p className="text-sm text-gray-500 mt-1">Buyers hire experts. Sellers earn. Everyone is escrow-protected.</p>
        {err && <div className="mt-4 bg-red-50 text-red-700 text-sm rounded-lg p-3">{err}</div>}
        {done && <div className="mt-4 bg-green-50 text-green-700 text-sm rounded-lg p-3">{done}</div>}
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div><label className="label">Full name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div><label className="label">Email</label><input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          <div><label className="label">Password (min 10 chars)</label><input type="password" minLength={10} className="input" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
          <div><label className="label">I am joining as</label>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setRole("BUYER")} className={`border rounded-lg p-4 text-left ${role === "BUYER" ? "border-acad-green bg-green-50" : ""}`}><b>🛒 Buyer</b><div className="text-xs text-gray-500">I need assignments/projects done</div></button>
              <button type="button" onClick={() => setRole("SELLER")} className={`border rounded-lg p-4 text-left ${role === "SELLER" ? "border-acad-green bg-green-50" : ""}`}><b>💼 Seller / Freelancer</b><div className="text-xs text-gray-500">I offer academic services</div></button>
            </div>
          </div>
          <button className="btn-green w-full">Create account</button>
          <p className="text-xs text-gray-400 text-center">By joining you agree to Acad Terms & Academic Integrity policy.</p>
        </form>
        <p className="text-sm text-center mt-4">Already have an account? <Link href="/login" className="text-acad-green font-semibold">Log in</Link></p>
      </div>
    </div>
  );
}
