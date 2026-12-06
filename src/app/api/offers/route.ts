import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB, uid, nowISO, type CustomOffer } from "@/lib/db";
import { offerUpdateMessage } from "@/lib/offers";
import { z } from "zod";
const schema = z.object({
  conversationId: z.string().uuid(), gigId: z.string().uuid(), requestId: z.string().uuid(),
  title: z.string().trim().min(5).max(160), scope: z.string().trim().min(20).max(5000),
  price: z.number().finite().min(5).max(10000).refine(n => Math.abs(Math.round(n * 100) - n * 100) < 0.000001, "Use at most two decimal places"),
  deliveryDays: z.number().int().min(1).max(180), revisions: z.number().int().min(0).max(20), expiresInDays: z.number().int().min(1).max(30),
}).strict();
export const POST = api(async req => {
  const seller = await getSessionUser();
  if (!seller || !["SELLER", "ADMIN"].includes(seller.role)) return Response.json({ error: "Seller account required" }, { status: 403 });
  const input = schema.parse(await req.json()), db = loadDB();
  const conversation = db.conversations.find(c => c.id === input.conversationId && [c.buyerId, c.sellerId].includes(seller.id));
  if (!conversation) return Response.json({ error: "Conversation not found" }, { status: 404 });
  const gig = db.gigs.find(g => g.id === input.gigId && g.sellerId === seller.id && g.status === "ACTIVE");
  if (!gig || (conversation.gigId && conversation.gigId !== gig.id)) return Response.json({ error: "Choose your active gig associated with this conversation" }, { status: 400 });
  const buyerId = conversation.buyerId === seller.id ? conversation.sellerId : conversation.buyerId;
  if (!db.users.some(u => u.id === buyerId && !u.suspended)) return Response.json({ error: "Buyer unavailable" }, { status: 409 });
  const existing = db.offers.find(o => o.sellerId === seller.id && o.requestId === input.requestId);
  if (existing) {
    if (existing.conversationId !== conversation.id) return Response.json({ error: "Request ID already used" }, { status: 409 });
    return Response.json({ offer: existing });
  }
  const time = nowISO();
  const offer: CustomOffer = { id: uid(), requestId: input.requestId, conversationId: conversation.id, gigId: gig.id, sellerId: seller.id, buyerId, title: input.title, scope: input.scope, price: input.price, deliveryDays: input.deliveryDays, revisions: input.revisions, expiresAt: new Date(Date.now() + input.expiresInDays * 86400000).toISOString(), status: "OPEN", orderId: null, createdAt: time, updatedAt: time };
  db.offers.push(offer);
  offerUpdateMessage(offer, seller.id, `Custom offer: ${offer.title}`); saveDB();
  return Response.json({ offer }, { status: 201 });
});
