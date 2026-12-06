import type { DB, User, Store } from "./db";
import { randomUUID } from "node:crypto";

// Acad's own initial policy. Adjust thresholds here; never trust client-provided level labels.
export const SELLER_LEVELS = [
  { key: "NEW", name: "New Seller", gigLimit: 4, orders: 0, clients: 0, sales: 0, rating: 0, days: 0, manual: false },
  { key: "LEVEL_1", name: "Level 1 Seller", gigLimit: 10, orders: 5, clients: 3, sales: 400, rating: 4.5, days: 30, manual: false },
  { key: "LEVEL_2", name: "Level 2 Seller", gigLimit: 10, orders: 20, clients: 10, sales: 2000, rating: 4.7, days: 60, manual: false },
  { key: "TOP_RATED", name: "Top Rated Seller", gigLimit: 30, orders: 50, clients: 20, sales: 10000, rating: 4.8, days: 90, manual: true },
] as const;
export function sellerProgress(db: DB, user: User, now = Date.now()) {
  const completed = db.orders.filter(o => o.sellerId === user.id && o.status === "COMPLETED" && o.escrowStatus === "RELEASED");
  const orderIds = new Set(completed.map(o => o.id));
  const reviews = db.reviews.filter(r => r.sellerId === user.id && orderIds.has(r.orderId));
  const rating = reviews.length ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0;
  const metrics = { orders: completed.length, clients: new Set(completed.map(o => o.buyerId)).size, sales: Math.round(completed.reduce((sum, o) => sum + o.price + o.extrasTotal, 0) * 100) / 100, rating, days: Math.max(0, Math.floor((now - Date.parse(user.memberSince)) / 86400000)) || 0 };
  const qualifies = (level: typeof SELLER_LEVELS[number]) => !user.suspended && Object.entries(metrics).every(([key, value]) => value >= level[key as keyof typeof metrics]);
  let index = 0;
  for (let i = 1; i < SELLER_LEVELS.length; i++) if (qualifies(SELLER_LEVELS[i]) && (!SELLER_LEVELS[i].manual || !!user.topRatedApprovedAt)) index = i;
  const level = SELLER_LEVELS[index], next = SELLER_LEVELS[index + 1] || null;
  const gigs = db.gigs.filter(g => g.sellerId === user.id && !["ARCHIVED", "DELETED"].includes(g.status));
  return { level, next, metrics, gigCount: gigs.length, activeGigCount: gigs.filter(g => g.status === "ACTIVE").length, availableSlots: Math.max(0, level.gigLimit - gigs.length), topRatedEligible: qualifies(SELLER_LEVELS[3]), topRatedApproved: !!user.topRatedApprovedAt, requirements: next ? Object.entries(metrics).map(([key, value]) => ({ key, value, target: next[key as keyof typeof metrics], met: value >= next[key as keyof typeof metrics] })) : [] };
}
export function refreshSellerLevel(db: DB, user: User) {
  const progress = sellerProgress(db, user);
  if (user.sellerLevel !== progress.level.name) {
    const from = user.sellerLevel;
    user.sellerLevel = progress.level.name;
    const now = new Date().toISOString();
    (db as Store).auditLogs?.push({ id: randomUUID(), action: "seller_level_changed", targetId: user.id, from, to: user.sellerLevel, actorId: "system", createdAt: now });
    db.notifications.unshift({ id: randomUUID(), userId: user.id, title: "Seller level updated", body: `Your level is ${user.sellerLevel}. Your gig limit is ${progress.level.gigLimit}.`, link: "/seller", isRead: false, createdAt: now });
  }
  // Preserve existing listings and order history after a downgrade; pause excess active gigs.
  db.gigs.filter(g => g.sellerId === user.id && g.status === "ACTIVE").sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)).slice(progress.level.gigLimit).forEach(g => { g.status = "PAUSED"; g.updatedAt = new Date().toISOString(); });
  return sellerProgress(db, user);
}
