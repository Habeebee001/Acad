import { loadDB, saveDB, uid, nowISO, notify, type CustomOffer } from "./db";
export function expireOffer(offer: CustomOffer) {
  if (offer.status === "OPEN" && Date.parse(offer.expiresAt) <= Date.now()) { offer.status = "EXPIRED"; offer.updatedAt = nowISO(); saveDB(); }
  return offer;
}
export function offerUpdateMessage(offer: CustomOffer, senderId: string, body: string) {
  const db = loadDB(), conversation = db.conversations.find(c => c.id === offer.conversationId)!;
  const receiverId = senderId === offer.sellerId ? offer.buyerId : offer.sellerId;
  const time = nowISO();
  db.messages.push({ id: uid(), conversationId: conversation.id, senderId, receiverId, gigId: offer.gigId, orderId: offer.orderId, body, attachment: "", isRead: false, offerId: offer.id, createdAt: time });
  conversation.lastMessage = body; conversation.lastAt = time;
  if (receiverId === conversation.buyerId) conversation.unreadBuyer++; else conversation.unreadSeller++;
  notify(db, receiverId, "Custom offer update", body, "/inbox"); saveDB();
}
