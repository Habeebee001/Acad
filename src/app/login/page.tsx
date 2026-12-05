"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function Login() {
  const [demo, setDemo] = useState(false);
  useEffect(() => { fetch("/api/config").then(r => r.json()).then(d => setDemo(d.demo)); }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const router = useRouter();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    const r = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    const d = await r.json();
    if (!r.ok) return setErr(d.error || "Login failed");
    router.push("/dashboard"); router.refresh();
  };
  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="card p-8">
        <h1 className="text-2xl font-extrabold">Welcome back to Acad</h1>
        <p className="text-sm text-gray-500 mt-1">Log in to order, message sellers and track deliveries.</p>
        {err && <div className="mt-4 bg-red-50 text-red-700 text-sm rounded-lg p-3">{err}</div>}
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div><label className="label">Email</label><input className="input" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          <div><label className="label">Password</label><input type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
          <button className="btn-green w-full">Log in</button>
        </form>
        {demo && <div className="mt-6 bg-gray-50 rounded-lg p-4 text-xs space-y-1">
          <b>Demo accounts</b> (password: password123)<br />
          Buyer: buyer@acad.test · Seller: sarah@acad.test · Admin: admin@acad.test
          <div className="flex gap-2 mt-2">
            <button onClick={() => { setEmail("buyer@acad.test"); setPassword("password123"); }} className="btn-outline !py-1 !px-3 !text-xs">Fill buyer</button>
            <button onClick={() => { setEmail("sarah@acad.test"); setPassword("password123"); }} className="btn-outline !py-1 !px-3 !text-xs">Fill seller</button>
            <button onClick={() => { setEmail("admin@acad.test"); setPassword("password123"); }} className="btn-outline !py-1 !px-3 !text-xs">Fill admin</button>
          </div>
        </div>}
        <Link className="text-sm text-acad-green block mt-4" href="/account-security">Forgot password or verify email?</Link>
        <p className="text-sm text-center mt-4">New to Acad? <Link href="/register" className="text-acad-green font-semibold">Create account</Link></p>
      </div>
    </div>
  );
}
