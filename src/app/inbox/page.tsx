"use client";
import { useEffect, useState, useRef } from "react";
import CustomOffers from "@/components/CustomOffers";
import UploadFiles from "@/components/UploadFiles";
import ReportButton from "@/components/ReportButton";
import Link from "next/link";
import { timeAgo } from "@/lib/utils";

export default function Inbox() {
  const activeId = useRef<string | null>(null);
  const [offers, setOffers] = useState<any[]>([]);
  const [convs, setConvs] = useState<any[]>([]);
  const [active, setActive] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false), [sendError, setSendError] = useState("");
  const [user, setUser] = useState<any>(null);

  const loadConvs = () => fetch("/api/messages").then((r) => r.json()).then((d) => setConvs(d.conversations || []));
  useEffect(() => { fetch("/api/auth/me").then((r) => r.json()).then((d) => setUser(d.user)); loadConvs(); }, []);
  useEffect(() => { const t = setInterval(loadConvs, 5000); return () => clearInterval(t); }, []);

  const open = (c: any) => {
    if (activeId.current !== c.id) { setMessages([]); setOffers([]); }
    activeId.current = c.id;
    setActive(c);
    fetch(`/api/conversations/${c.id}`).then((r) => r.json()).then((d) => { if (activeId.current === c.id) { setMessages(d.messages || []); setOffers(d.offers || []); } loadConvs(); });
  };

  useEffect(() => {
    const refresh = () => { loadConvs(); if (active) fetch(`/api/conversations/${active.id}`).then(r => r.json()).then(d => { if (activeId.current === active.id) { setMessages(d.messages || []); setOffers(d.offers || []); } }); };
    window.addEventListener("acad:update", refresh);
    const timer = setInterval(refresh, 10000);
    return () => { window.removeEventListener("acad:update", refresh); clearInterval(timer); };
  }, [active?.id]);

  const send = async () => {
    if (sending || !body.trim() || !active || !user) return;
    const otherId = active.buyerId === user.id ? active.sellerId : active.buyerId;
    const target = active; setSending(true); setSendError("");
    try {
      const r = await fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ conversationId: target.id, receiverId: otherId, gigId: target.gigId, orderId: target.orderId, body, attachment: attachments[0] }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Unable to send message");
      if (activeId.current === target.id) { setBody(""); open(target); }
    } catch (e) { setSendError(e instanceof Error ? e.message : "Unable to send message. Try again."); }
    finally { setSending(false); }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-extrabold">Inbox </h1>
      <p className="text-gray-500 mt-1">Connect directly with buyers and sellers. Conversations are tied to gigs and orders.</p>
      <div className="grid md:grid-cols-3 gap-6 mt-8">
        <div className={`card divide-y ${active ? "hidden md:block" : ""}`}>
          {convs.length === 0 && <div className="p-8 text-center text-gray-500 text-sm">No conversations yet. <Link href="/gigs" className="text-acad-green font-semibold">Browse gigs</Link> and click “Contact seller”.</div>}
          {convs.map((c) => (
            <button key={c.id} onClick={() => open(c)} disabled={sending} aria-pressed={active?.id === c.id} className={`w-full text-left p-4 hover:bg-gray-50 ${active?.id === c.id ? "bg-green-50" : ""}`}>
              <div className="flex items-center gap-2"><span className="w-8 h-8 rounded-full bg-acad-green text-white flex items-center justify-center font-bold text-xs">{c.other?.name?.[0]}</span><b className="text-sm">{c.other?.name}</b><span className="ml-auto text-xs text-gray-400">{timeAgo(c.lastAt)}</span></div>
              <div className="text-sm text-gray-600 line-clamp-2 mt-1">{c.lastMessage}</div>
              {c.gig && <div className="text-xs text-acad-green mt-1 line-clamp-1">{c.gig.title}</div>}
            </button>
          ))}
        </div>
        <div className={`card md:col-span-2 flex-col min-w-0 min-h-[500px] ${active ? "flex" : "hidden md:flex"}`}>
          {!active ? <div className="flex-1 flex items-center justify-center text-gray-400">Select a conversation</div> : (
            <>
              <div className="p-4 border-b"><button disabled={sending} className="md:hidden block mb-3 text-sm text-acad-green font-semibold" onClick={() => { activeId.current = null; setActive(null); }}>Back to conversations</button><b>{active.other?.name || "Chat"}</b> {active.gig && <Link href={`/gigs/${active.gigId}`} className="text-acad-green text-sm ml-2">{active.gig.title}</Link>}</div>
              {user && <CustomOffers key={active.id} conversation={active} user={user} offers={offers} refresh={() => open(active)} />}
              <div className="flex-1 p-4 space-y-3 overflow-auto">
                {messages.map((m) => (
                  <div key={m.id} className={`flex ${m.senderId === user?.id ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${m.senderId === user?.id ? "bg-acad-green text-white" : "bg-gray-100"}`}>
                      <div className="whitespace-pre-wrap break-words">{m.body}</div>{m.attachment && <a href={`/api/uploads/${m.attachment}/download`} className="underline text-xs">Download attachment</a>}
                      <ReportButton targetId={m.id} targetType="message" />
                      <div className="text-[10px] opacity-60 mt-1">{timeAgo(m.createdAt)}</div>
                    </div>
                  </div>
                ))}
              </div>
              <details className="px-4 py-2 text-sm"><summary className="cursor-pointer">Attach a file</summary><UploadFiles onChange={setAttachments} /></details>
              {sendError && <p role="alert" className="p-4 text-sm text-red-700">{sendError}</p>}
              <div className="p-4 border-t flex gap-2">
                <input aria-label="Message" disabled={sending} maxLength={5000} className="input" value={body} onChange={(e) => setBody(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && send()} placeholder="Type a message…" />
                <button disabled={sending || !body.trim()} onClick={send} className="btn-green">{sending ? "Sending…" : "Send"}</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
