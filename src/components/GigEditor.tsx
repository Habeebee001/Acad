"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {buyerServiceFee} from "@/lib/pricing";
import {money} from "@/lib/utils";
import { CATEGORIES, DISCIPLINES, INSTITUTION_TYPES } from "@/lib/utils";

export default function GigEditor({editId}:{editId?:string}) {
  const router = useRouter();
  const publishing = useRef(false), publishKey = useRef("");
  const [busy,setBusy]=useState(false), [imageBusy,setImageBusy]=useState(false), [imageMessage,setImageMessage]=useState(""), [preview,setPreview]=useState("");
  const [loaded,setLoaded]=useState(!editId),[baseline,setBaseline]=useState<any>(null);
  const [feePolicy,setFeePolicy]=useState<any>(null);
  useEffect(()=>{fetch("/api/fees").then(r=>r.json()).then(d=>setFeePolicy(d.policy)).catch(()=>{});},[]);
  const [progress, setProgress] = useState<any>(null);
  useEffect(() => { fetch("/api/seller/progress",{signal:AbortSignal.timeout(15000)}).then(r => r.json()).then(setProgress).catch(()=>setErr("Seller progress could not be loaded. Reload to retry.")); }, []);
  const [form, setForm] = useState({ title: "", category: "Assignments", subcategory: "", discipline: "Computer Science", institutionType: "University", description: "", tags: "", image: "", requirements: "" });
  const [pkgs, setPkgs] = useState([
    { name: "Basic", price: 50, deliveryDays: 5, revisions: 1, features: "" },
    { name: "Standard", price: 120, deliveryDays: 10, revisions: 2, features: "" },
    { name: "Premium", price: 250, deliveryDays: 20, revisions: 4, features: "" },
  ]);
  const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  useEffect(()=>{if(!editId)return;fetch("/api/seller/gigs",{signal:AbortSignal.timeout(15000)}).then(r=>r.json()).then(d=>{const g=d.gigs?.find((x:any)=>x.id===editId);if(!g)throw Error("Gig not found or you do not own it");setBaseline(g);setForm({title:g.title,category:g.category,subcategory:g.subcategory,discipline:g.discipline,institutionType:g.institutionType,description:g.description,tags:g.tags.join(", "),image:g.images[0]?.startsWith("/api/gig-images/")?g.images[0]:"",requirements:g.requirements});setPkgs(g.packages.map((p:any)=>({...p,features:p.features.join(", ")})));if(g.images[0]&&!g.images[0].startsWith("/api/gig-images/"))setImageMessage("This legacy cover must be replaced with a verified upload, or the gig will be saved without it.");setLoaded(true);}).catch(e=>setErr(e.message));},[editId]);
  const set = (k: string, v: string) => setForm({ ...form, [k]: v });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if(publishing.current || imageBusy)return; publishing.current=true;setBusy(true);setErr("");
    if(!publishKey.current)publishKey.current=crypto.randomUUID();
    try {
    const {image,...fields}=form;
    const body = {
      ...fields, tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      images: form.image ? [form.image] : [],
      packages: pkgs.map((p) => ({ ...p, features: p.features.split(",").map((f) => f.trim()).filter(Boolean) })),
      extras: baseline?.extras || [], faqs: baseline?.faqs || [],
    };
    const r = await fetch(editId?`/api/gigs/${editId}`:"/api/gigs", { method: editId?"PATCH":"POST", headers: { "Content-Type": "application/json", "Idempotency-Key":publishKey.current }, body: JSON.stringify(body) });
    const d = await r.json();
    if (!r.ok) throw Error(d.error || "Failed to create gig");
    setOk(editId?"Gig updated. Existing orders keep their agreed terms.":"Gig published! Redirecting…"); router.push(editId?"/seller":`/gigs/${d.gig.id}`);
    }catch(error){setErr(error instanceof Error?error.message:"Publishing failed. Please retry.");publishing.current=false;setBusy(false); }
  };

  async function uploadCover(file?:File){
    setForm(f=>({...f,image:""}));setPreview("");if(!file)return;
    if(!["image/png","image/jpeg"].includes(file.type)||file.size>2*1024*1024){setImageMessage("Choose a PNG or JPEG up to 2 MB.");return;}
    setImageBusy(true);setImageMessage("Checking image for names, branding and unsafe content…");
    try{
      const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=reject;reader.readAsDataURL(file);});
      const response=await fetch("/api/gig-images",{method:"POST",signal:AbortSignal.timeout(30000),headers:{"Content-Type":"application/json"},body:JSON.stringify({data})});
      const result=await response.json();if(!response.ok)throw Error(result.error||"Image verification failed");
      setForm(f=>({...f,image:result.image}));setPreview(`data:${file.type};base64,${data}`);setImageMessage(result.message);
    }catch(error){setImageMessage(error instanceof Error?error.message:"Image could not be verified. Try again.");}finally{setImageBusy(false);}
  }
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-extrabold">{editId?"Edit your gig":"Create a new gig"}</h1>
      <p className="text-gray-500 mt-1">Describe your academic support service and define three clear pricing tiers. Each tier should explain its scope, price and delivery terms.</p>
      {progress?.level && <div className="card p-4 mt-5 text-sm"><b>{progress.level.name}</b> · {progress.gigCount}/{progress.level.gigLimit} gigs used · {progress.availableSlots} slots available. <a className="text-acad-green underline" href="/seller">Manage gigs and level progress</a></div>}
      {err && <div className="mt-4 bg-red-50 text-red-700 rounded-lg p-3 text-sm">{err}</div>}
      {ok && <div className="mt-4 bg-green-50 text-green-700 rounded-lg p-3 text-sm">{ok}</div>}
      <form onSubmit={submit} className="card p-6 mt-6 space-y-5"><fieldset disabled={busy||!loaded} className="space-y-5 min-w-0">
        <div><label className="label">Gig title</label><input className="input" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="I will mentor you in statistical analysis for your research" minLength={10} maxLength={160} required /></div>
        <div className="grid md:grid-cols-3 gap-4">
          <div><label className="label">Category</label><select className="input" value={form.category} onChange={(e) => set("category", e.target.value)}>{CATEGORIES.map((c) => <option key={c.name}>{c.name}</option>)}</select></div>
          <div><label className="label">Subcategory</label><input className="input" value={form.subcategory} onChange={(e) => set("subcategory", e.target.value)} placeholder="e.g. Final Year Projects" /></div>
          <div><label className="label">Discipline</label><select className="input" value={form.discipline} onChange={(e) => set("discipline", e.target.value)}>{DISCIPLINES.map((d) => <option key={d}>{d}</option>)}</select></div>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div><label className="label">Institution type</label><select className="input" value={form.institutionType} onChange={(e) => set("institutionType", e.target.value)}>{INSTITUTION_TYPES.map((d) => <option key={d}>{d}</option>)}</select></div>
          <div><label className="label" htmlFor="gig-cover">Gig cover image (optional)</label><input id="gig-cover" type="file" accept="image/png,image/jpeg" disabled={imageBusy||busy} onChange={e=>void uploadCover(e.target.files?.[0])}/><p className="text-xs text-gray-500 mt-2">PNG or JPEG, up to 2 MB and 16 megapixels. Use an image of the service, not your personal brand. No names, logos, watermarks, usernames, contact details or external promotions. Uploading sends the image to Google Gemini for an automated check; AI can make mistakes. Approved covers become public with your gig.</p>{imageMessage&&<p role="status" className="text-sm mt-2">{imageMessage}</p>}{(preview||form.image)&&<><img src={preview||form.image} alt="Approved gig cover preview" className="mt-3 rounded-lg max-h-40"/><button type="button" className="text-sm underline" onClick={()=>{setForm(f=>({...f,image:""}));setPreview("");setImageMessage("");}}>Remove cover</button></>}</div>
        </div>
        <div><label className="label">Description</label><textarea className="input" rows={5} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Explain the learning support you provide, deliverables, scope, exclusions and your relevant experience." minLength={30} maxLength={10000} required /></div>
        <div><label className="label">Tags (comma separated)</label><input className="input" value={form.tags} onChange={(e) => set("tags", e.target.value)} placeholder="thesis, research, python" /></div>
        <div><label className="label">Requirements from buyer</label><textarea className="input" rows={2} value={form.requirements} onChange={(e) => set("requirements", e.target.value)} placeholder="List the brief, file formats and background the buyer must provide. Do not request passwords or unnecessary personal details." maxLength={4000} /></div>
        <div>
          <div className="label">Packages (Basic / Standard / Premium)</div>
          <div className="grid md:grid-cols-3 gap-4">
            {pkgs.map((p, i) => (
              <div key={i} className="border rounded-lg p-4 space-y-2">
                <h3 className="font-semibold">{["Basic","Standard","Premium"][i]} tier</h3>
                <label className="block text-sm">Package name<input required maxLength={40} className="input" value={p.name} onChange={e=>setPkgs(pkgs.map((x,j)=>j===i?{...x,name:e.target.value}:x))}/></label><p className="text-xs text-gray-500">A short name for this scope, e.g. “Research starter”.</p>
                <label className="block text-sm">Package price (USD)<input required min={5} max={10000} step="0.01" type="number" className="input" placeholder="Price $" value={p.price} onChange={(e) => setPkgs(pkgs.map((x, j) => j === i ? { ...x, price: Number(e.target.value) } : x))} /></label><p className="text-xs text-gray-500">Your service price before the buyer fee. Seller fees are deducted from earnings.</p>{feePolicy&&<p className="text-xs text-gray-600">Current policy: buyer pays {money(p.price+buyerServiceFee(p.price,feePolicy))}; seller commission {Number((feePolicy.sellerRate*100).toFixed(2))}% ({money(Math.round(p.price*feePolicy.sellerRate*100)/100)}), estimated seller net {money(p.price-Math.round(p.price*feePolicy.sellerRate*100)/100)}. Checkout locks the applicable fees.</p>}
                <label className="block text-sm">Delivery time (days)<input required min={1} max={180} type="number" className="input" placeholder="Delivery days" value={p.deliveryDays} onChange={(e) => setPkgs(pkgs.map((x, j) => j === i ? { ...x, deliveryDays: Number(e.target.value) } : x))} /></label><p className="text-xs text-gray-500">Calendar days needed to complete this package.</p>
                <label className="block text-sm">Included revisions<input required min={0} max={20} type="number" className="input" placeholder="Revisions" value={p.revisions} onChange={(e) => setPkgs(pkgs.map((x, j) => j === i ? { ...x, revisions: Number(e.target.value) } : x))} /></label><p className="text-xs text-gray-500">Number of in-scope correction rounds. Enter 0 for none.</p>
                <label className="block text-sm">Included deliverables<input maxLength={2000} className="input" placeholder="One mentoring session, analysis notes" value={p.features} onChange={(e) => setPkgs(pkgs.map((x, j) => j === i ? { ...x, features: e.target.value } : x))} /></label><p className="text-xs text-gray-500">List exactly what the buyer receives, separated by commas.</p>
              </div>
            ))}
          </div>
        </div>
        <button disabled={busy || imageBusy || !loaded || !progress?.level || ( !editId && progress.availableSlots === 0)} className="btn-green w-full disabled:opacity-40">{busy?(editId?"Saving…":"Publishing…"):imageBusy?"Verifying cover…":!editId&&progress?.availableSlots === 0 ? "Gig limit reached" : editId?"Save changes":"Publish gig"}</button>
      </fieldset></form>
    </div>
  );
}
