import type { DB, User } from "./db";
// Deliberate allowlist: never expose authentication, wallet or private order data.
export function sellerProfile(db: DB, seller: User) {
 const completed = db.orders.filter(o => o.sellerId === seller.id && o.status === "COMPLETED");
 const ids = new Set(completed.map(o => o.id));
 const reviews = db.reviews.filter(r => ids.has(r.orderId)).sort((a,b) => Date.parse(b.createdAt)-Date.parse(a.createdAt));
 return {
  seller: { id: seller.id, name: seller.name, username: seller.username, headline: seller.headline || "", bio: seller.bio, country: seller.country, languages: seller.languages, skills: seller.skills, sellerLevel: seller.sellerLevel, memberSince: seller.memberSince, availability: seller.availability || "AVAILABLE", portfolio: seller.portfolio || [], completedOrders: completed.length, rating: reviews.length ? Math.round(reviews.reduce((n,r)=>n+r.rating,0)/reviews.length*10)/10 : 0, ratingCount: reviews.length },
  gigs: db.gigs.filter(g => g.sellerId === seller.id && g.status === "ACTIVE"),
  reviews: reviews.slice(0,50).map(r => ({ id:r.id, rating:r.rating, comment:r.comment, createdAt:r.createdAt, buyerName: (db.users.find(u=>u.id===r.buyerId)?.name || "Buyer").split(" ")[0], serviceTitle: db.gigs.find(g=>g.id===r.gigId)?.title || "Service" })),
 };
}
