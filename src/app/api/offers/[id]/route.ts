import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB, nowISO } from "@/lib/db";
import { z } from "zod";
import { placeOrder } from "@/lib/order-placement";
import { expireOffer, offerUpdateMessage } from "@/lib/offers";
const schema = z.object({ feePolicyVersion:z.string().max(100).optional(), action: z.enum(["accept", "decline", "withdraw"]), requirements: z.string().trim().max(5000).default(""), files: z.array(z.string().uuid()).max(10).default([]) }).strict();
export const PATCH = api(async (req, context) => {
  const user = await getSessionUser(), { id } = await context.params;
  if (!user) return Response.json({ error: "Log in first" }, { status: 401 });
  const input = schema.parse(await req.json()), db = loadDB();
  const offer = db.offers.find(o => o.id === id && [o.buyerId, o.sellerId].includes(user.id));
  if (!offer) return Response.json({ error: "Offer not found" }, { status: 404 });
  if ((input.action === "withdraw" && user.id !== offer.sellerId) || (input.action !== "withdraw" && user.id !== offer.buyerId)) return Response.json({ error: "You cannot perform this action" }, { status: 403 });
  if (input.action === "accept" && offer.status === "ACCEPTED") return Response.json({ order: db.orders.find(o => o.id === offer.orderId), offer });
  expireOffer(offer);
  if (offer.status !== "OPEN") return Response.json({ error: `Offer is ${offer.status.toLowerCase()}`, offer }, { status: 409 });
  if (input.action === "accept") {
    const gig = db.gigs.find(g => g.id === offer.gigId);
    if (!gig) return Response.json({ error: "Service unavailable" }, { status: 409 });
    const order = placeOrder(user, gig, { name: `Custom: ${offer.title}`, price: offer.price, deliveryDays: offer.deliveryDays, revisions: offer.revisions, requirements: input.requirements, files: input.files, customOfferId: offer.id, customScope: offer.scope, feePolicyVersion:input.feePolicyVersion });
    offer.status = "ACCEPTED"; offer.orderId = order.id; offer.updatedAt = nowISO();
    offerUpdateMessage(offer, user.id, `Custom offer accepted: ${offer.title}`); saveDB();
    return Response.json({ order, offer }, { status: 201 });
  }
  offer.status = input.action === "decline" ? "DECLINED" : "WITHDRAWN"; offer.updatedAt = nowISO();
  offerUpdateMessage(offer, user.id, `Custom offer ${offer.status.toLowerCase()}: ${offer.title}`); saveDB();
  return Response.json({ offer });
});
