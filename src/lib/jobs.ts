import { refreshSellerLevel } from "./seller-levels";
import { loadDB, saveDB, nowISO, uid, addTransaction, releaseEscrow } from "./db";
import crypto from "node:crypto";
export function authorizedJob(req: Request) {
  const expected = process.env.CRON_SECRET;
  const actual = req.headers.get("authorization") || "";
  return !!expected && actual.length === `Bearer ${expected}`.length && crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(`Bearer ${expected}`));
}
export function settleOrders() {
  const db = loadDB();
  let completed = 0, cleared = 0;
  for (const order of db.orders) {
    if (order.status === "DELIVERED" && order.escrowStatus === "HELD" && order.autoCompleteAt && Date.parse(order.autoCompleteAt) <= Date.now()) {
      order.status = "COMPLETED"; order.completedAt = nowISO(); order.escrowStatus = "RELEASED";
      releaseEscrow(db, order); completed++;
      db.orderEvents.push({ id: uid(), orderId: order.id, action: "auto_complete", actorId: "system", createdAt: nowISO() });
    } else if (["QUEUED", "IN_PROGRESS", "REVISION_REQUESTED"].includes(order.status) && Date.parse(order.dueDate) < Date.now()) order.status = "LATE";
  }
  for (const tx of db.transactions) {
    if (tx.type !== "PENDING_EARNING" || (tx as any).clearedAt || Date.parse(tx.createdAt) + 14 * 86400000 > Date.now()) continue;
    const seller = db.users.find(u => u.id === tx.userId);
    if (!seller) continue;
    seller.pendingClearance = Math.max(0, Math.round((seller.pendingClearance - tx.amount) * 100) / 100);
    (tx as any).clearedAt = nowISO();
    addTransaction(db, seller.id, "CLEARANCE", tx.amount, "Earnings cleared", tx.orderId); cleared++;
  }
  db.authTokens = db.authTokens.filter(x => Date.parse(x.expiresAt) > Date.now());
  db.users.filter(u => ["SELLER", "ADMIN"].includes(u.role)).forEach(u => refreshSellerLevel(db, u));
  saveDB();
  return { completed, cleared };
}
