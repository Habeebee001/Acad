'use client';
import { useState } from 'react';
import Link from 'next/link';
export default function AdminSetup(){
 const [password,setPassword]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[done,setDone]=useState(false);
 async function submit(e:React.FormEvent){e.preventDefault();if(busy)return;setBusy(true);setMessage('');try{
  const r=await fetch('/api/admin/bootstrap',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});const d=await r.json();setMessage(d.message||d.error);if(r.ok){setDone(true);setPassword('');}
 }catch{setMessage('Setup could not finish. Please try again.');}finally{setBusy(false);}}
 return <section className="card p-6 max-w-md mx-auto mt-6 text-left"><h1 className="text-xl font-semibold">Administrator & owner setup</h1><p className="text-sm text-gray-500 my-3">This account is not currently an administrator. One-time setup requires operator authorization for your signed-in email and is disabled once any administrator exists.</p>{!done&&<form onSubmit={submit}><label className="block text-sm">Confirm your existing Acad password<input type="password" autoComplete="current-password" required maxLength={128} className="input mt-2" value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label><button className="btn-green mt-4" disabled={busy}>{busy?'Checking authorization…':'Activate Super Admin access'}</button></form>}{message&&<p role="status" className="mt-4 text-sm">{message}</p>}<Link href="/login" className="text-acad-green underline block mt-4 text-sm">Go to sign in</Link></section>;
}
