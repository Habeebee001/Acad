import test from 'node:test';
import assert from 'node:assert/strict';
import { sellerProgress, refreshSellerLevel, SELLER_LEVELS } from '../src/lib/seller-levels.ts';
function fixture(count = 0, rating = 5) {
  const user = { id: 'seller', memberSince: new Date(Date.now() - 120 * 86400000).toISOString(), sellerLevel: 'New Seller' };
  const orders = Array.from({ length: count }, (_, i) => ({ id: `o${i}`, buyerId: `b${i}`, sellerId: 'seller', price: 250, extrasTotal: 0, status: 'COMPLETED', escrowStatus: 'RELEASED' }));
  const db = { users: [user], orders, gigs: [], reviews: orders.map(o => ({ orderId: o.id, sellerId: 'seller', rating })), notifications: [], auditLogs: [] };
  return { db, user };
}
test('seller limits are centralized and derived from verified activity, not a supplied label', () => {
  const { db, user } = fixture(); user.sellerLevel = 'Top Rated Seller'; user.ratingCount = 500;
  assert.deepEqual(SELLER_LEVELS.map(x => x.gigLimit), [4, 10, 10, 30]);
  assert.equal(sellerProgress(db, user).level.key, 'NEW');
});
test('automatic promotion, independent requirements and manual Top Rated approval', () => {
  for (const [count, expected] of [[5, 'LEVEL_1'], [20, 'LEVEL_2'], [50, 'LEVEL_2']]) {
    const { db, user } = fixture(count); assert.equal(sellerProgress(db, user).level.key, expected);
  }
  const { db, user } = fixture(50);
  assert.equal(sellerProgress(db, user).topRatedEligible, true);
  user.topRatedApprovedAt = new Date().toISOString(); assert.equal(sellerProgress(db, user).level.key, 'TOP_RATED');
  db.orders.forEach(o => o.buyerId = 'same-buyer'); assert.equal(sellerProgress(db, user).level.key, 'NEW');
});
test('cancelled orders and their reviews cannot count toward levels', () => {
  const { db, user } = fixture(5); db.orders[0].status = 'CANCELLED'; assert.equal(sellerProgress(db, user).level.key, 'NEW');
});
test('downgrades pause excess active gigs without deleting or duplicating notifications', () => {
  const { db, user } = fixture(0); user.sellerLevel = 'Level 2 Seller';
  db.gigs = Array.from({ length: 7 }, (_, i) => ({ id: `g${i}`, sellerId: user.id, status: 'ACTIVE', createdAt: '2026-01-01' }));
  const progress = refreshSellerLevel(db, user);
  assert.equal(progress.activeGigCount, 4); assert.equal(progress.gigCount, 7); assert.equal(db.gigs.length, 7);
  refreshSellerLevel(db, user); assert.equal(db.notifications.length, 1);
  db.gigs[0].status = 'ARCHIVED'; assert.equal(sellerProgress(db, user).gigCount, 6);
});
