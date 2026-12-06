import { expireOffer } from "@/lib/offers";
import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB, saveDB } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

async function handleGET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const db = loadDB();
  const conv = db.conversations.find((c) => c.id === id);
  if (!conv) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (conv.buyerId !== user.id && conv.sellerId !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const messages = db.messages.filter((m) => m.conversationId === conv.id).sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  // mark read
  messages.forEach((m) => { if (m.receiverId === user.id) m.isRead = true; });
  if (conv.buyerId === user.id) conv.unreadBuyer = 0; else conv.unreadSeller = 0;
  saveDB();
  const participant = db.users.find((u) => u.id === (conv.buyerId === user.id ? conv.sellerId : conv.buyerId));
  const other = participant ? { id: participant.id, name: participant.name } : null;
  const gig = conv.gigId ? db.gigs.find((g) => g.id === conv.gigId) : null;
  const order = conv.orderId ? db.orders.find((o) => o.id === conv.orderId) : null;
  const offers = db.offers.filter(o => o.conversationId === conv.id).map(expireOffer);
  return NextResponse.json({ conversation: conv, messages, other, gig, order, offers });
}

export const GET = api(handleGET);
