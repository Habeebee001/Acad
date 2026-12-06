import { requireOwnedFiles } from "@/lib/storage";
import { messageSchema } from "@/lib/validation";
import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB, saveDB, uid, nowISO, notify } from "@/lib/db";
import { getSessionUser, publicUser } from "@/lib/auth";

// GET conversations for current user
async function handleGET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const db = loadDB();
  const convs = db.conversations.filter((c) => c.buyerId === user.id || c.sellerId === user.id)
    .sort((a, b) => +new Date(b.lastAt) - +new Date(a.lastAt))
    .map((c) => ({
      ...c,
      other: db.users.filter((u) => u.id === (c.buyerId === user.id ? c.sellerId : c.buyerId)).map((u) => ({ id: u.id, name: u.name }))[0],
      gig: c.gigId ? db.gigs.find((g) => g.id === c.gigId) : null,
    }));
  return NextResponse.json({ conversations: convs });
}

// POST: send message (creates conversation if needed)
async function handlePOST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const { receiverId, conversationId, gigId, orderId, body, attachment } = messageSchema.parse(await req.json());
  if (!receiverId || !body) return NextResponse.json({ error: "Receiver and message required" }, { status: 400 });
  if (receiverId === user.id) return NextResponse.json({ error: "Cannot message yourself" }, { status: 400 });
  const db = loadDB();
  if (!db.users.some(u => u.id === receiverId && !u.suspended)) return NextResponse.json({ error: "Recipient unavailable" }, { status: 404 });
  const participantsMatch = (c: { buyerId: string; sellerId: string }) =>
    (c.buyerId === user.id && c.sellerId === receiverId) || (c.buyerId === receiverId && c.sellerId === user.id);
  let conv = conversationId ? db.conversations.find(c => c.id === conversationId && participantsMatch(c)) : undefined;
  if (conversationId && !conv) return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  const gig = gigId ? db.gigs.find(g => g.id === gigId) : null;
  const order = orderId ? db.orders.find(o => o.id === orderId) : null;
  if (gigId && (!gig || ![user.id, receiverId].includes(gig.sellerId))) return NextResponse.json({ error: "Invalid conversation service" }, { status: 400 });
  if (orderId && (!order || !participantsMatch(order) || (gigId && order.gigId !== gigId))) return NextResponse.json({ error: "Invalid conversation order" }, { status: 403 });
  if (conv && ((gigId && conv.gigId !== gigId) || (orderId && conv.orderId !== orderId))) return NextResponse.json({ error: "Conversation context mismatch" }, { status: 400 });
  if (!conv) conv = db.conversations.find(c => participantsMatch(c) && c.gigId === (gigId || null) && c.orderId === (orderId || null));
  const t = nowISO();
  if (!conv) {
    if (gig && gig.status !== "ACTIVE") return NextResponse.json({ error: "Service unavailable" }, { status: 409 });
    const receiver = db.users.find(u => u.id === receiverId)!;
    const buyerId = order ? order.buyerId : gig ? (gig.sellerId === user.id ? receiverId : user.id) : user.role === "BUYER" || receiver.role === "SELLER" ? user.id : receiverId;
    const sellerId = buyerId === user.id ? receiverId : user.id;
    conv = { id: uid(), buyerId, sellerId, gigId: gigId || null, orderId: orderId || null, lastMessage: body, lastAt: t, unreadBuyer: 0, unreadSeller: 0, createdAt: t };
    db.conversations.push(conv);
  }
  const msg = { id: uid(), conversationId: conv.id, senderId: user.id, receiverId, gigId: conv.gigId, orderId: conv.orderId, body, attachment: attachment || "", isRead: false, createdAt: t };
  if (attachment) { requireOwnedFiles([attachment], user.id); const file = db.uploads.find(x => x.id === attachment)!; file.messageId = msg.id; }
  db.messages.push(msg);
  conv.lastMessage = body; conv.lastAt = t;
  if (conv.buyerId === receiverId) conv.unreadBuyer += 1; else conv.unreadSeller += 1;
  notify(db, receiverId, "New message 💬", body.slice(0, 80), "/inbox");
  saveDB();
  return NextResponse.json({ message: msg, conversation: conv }, { status: 201 });
}

export const GET = api(handleGET);
export const POST = api(handlePOST);
