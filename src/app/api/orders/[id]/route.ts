import { requireOwnedFiles } from "@/lib/storage";
import { orderActionSchema } from "@/lib/validation";
import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB, saveDB, nowISO, notify, addTransaction, POLICIES, releaseEscrow, uid } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

// PATCH order actions: accept | deliver | revision | complete | cancel | dispute
async function handlePATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const db = loadDB();
  const order = db.orders.find((o) => o.id === id);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const isBuyer = order.buyerId === user.id, isSeller = order.sellerId === user.id;
  if (!isBuyer && !isSeller && user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { action, note, files } = orderActionSchema.parse(await req.json());
  const t = nowISO();

  if (action === "accept") {
    if (!isSeller) return NextResponse.json({ error: "Only seller can accept" }, { status: 403 });
    if (order.status !== "QUEUED") return NextResponse.json({ error: "Order is not queued" }, { status: 400 });
    order.status = "IN_PROGRESS"; notify(db, order.buyerId, "Seller accepted your order", "Work has started. Track progress in Orders.", "/orders");
  } else if (action === "deliver") {
    if (!isSeller) return NextResponse.json({ error: "Only seller can deliver" }, { status: 403 });
    if (!["IN_PROGRESS", "QUEUED", "REVISION_REQUESTED", "LATE"].includes(order.status)) return NextResponse.json({ error: "Cannot deliver in current state" }, { status: 400 });
    requireOwnedFiles(files || [], user.id);
    db.uploads.filter(x => (files || []).includes(x.id)).forEach(x => { x.orderId = order.id; });
    order.status = "DELIVERED"; order.deliveredAt = t; order.deliveryNote = note || "";
    order.deliveryFiles = files || order.deliveryFiles;
    order.autoCompleteAt = new Date(Date.now() + POLICIES.AUTO_COMPLETE_DAYS * 86400000).toISOString();
    notify(db, order.buyerId, "Delivery received 📦", `Your order was delivered. Review it within ${POLICIES.AUTO_COMPLETE_DAYS} days or it auto-completes.`, "/orders");
  } else if (action === "revision") {
    if (!isBuyer) return NextResponse.json({ error: "Only buyer can request revision" }, { status: 403 });
    if (order.status !== "DELIVERED") return NextResponse.json({ error: "Can only request revision after delivery" }, { status: 400 });
    if (order.revisionsUsed >= order.revisionsAllowed) return NextResponse.json({ error: `Revision limit reached (${order.revisionsAllowed}). You can open a dispute or complete the order.` }, { status: 400 });
    order.status = "REVISION_REQUESTED"; order.revisionsUsed += 1; order.autoCompleteAt = null;
    notify(db, order.sellerId, "Revision requested 🔄", `Buyer requested revision ${order.revisionsUsed}/${order.revisionsAllowed}: ${note || ""}`, "/orders");
  } else if (action === "complete") {
    if (!isBuyer && user.role !== "ADMIN") return NextResponse.json({ error: "Only buyer can complete" }, { status: 403 });
    if (order.status !== "DELIVERED") return NextResponse.json({ error: "Can only complete after delivery" }, { status: 400 });
    order.status = "COMPLETED"; order.completedAt = t; order.escrowStatus = "RELEASED"; order.autoCompleteAt = null;
    releaseEscrow(db, order);
  } else if (action === "cancel") {
    if (!["QUEUED", "IN_PROGRESS", "LATE", "REVISION_REQUESTED"].includes(order.status)) return NextResponse.json({ error: "Already closed" }, { status: 400 });
    // Full escrow refund to buyer (Acad demo policy: before delivery = full refund)
    order.status = "CANCELLED"; order.escrowStatus = "REFUNDED";
    addTransaction(db, order.buyerId, "REFUND", order.total, `Refund for cancelled order`, order.id);
    notify(db, order.buyerId, "Order cancelled", `Refund of ${order.total.toFixed(2)} returned to your wallet.`, "/orders");
    notify(db, order.sellerId, "Order cancelled", "This order was cancelled. Escrow refunded to buyer.", "/orders");
  } else if (action === "dispute") {
    if (!["QUEUED", "IN_PROGRESS", "DELIVERED", "LATE", "REVISION_REQUESTED"].includes(order.status)) return NextResponse.json({ error: "Cannot dispute this order" }, { status: 400 });
    order.status = "DISPUTED";
    db.disputes = db.disputes.filter(d => d.orderId !== order.id);
    db.disputes.unshift({ id: order.id + "-d", orderId: order.id, raisedBy: user.id, reason: note || "Quality issue", description: note || "", status: "OPEN", resolution: "", createdAt: t });
    notify(db, order.buyerId, "Dispute opened", "Our Resolution Center will review within 48 hours.", "/orders");
    notify(db, order.sellerId, "Dispute opened", "A dispute was opened on this order. Escrow is frozen pending review.", "/orders");
  } else {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
  db.orderEvents.push({ id: uid(), orderId: order.id, actorId: user.id, action, note, files: files || [], createdAt: t });
  order.updatedAt = t; saveDB();
  return NextResponse.json({ order });
}

export const PATCH = api(handlePATCH);
