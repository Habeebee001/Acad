import { refreshSellerLevel } from "@/lib/seller-levels";
import { reviewSchema } from "@/lib/validation";
import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB, saveDB, uid, nowISO } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

async function handlePOST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const { orderId, rating, comment } = reviewSchema.parse(await req.json());
  const db = loadDB();
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.buyerId !== user.id) return NextResponse.json({ error: "Only the buyer can review" }, { status: 403 });
  if (order.status !== "COMPLETED") return NextResponse.json({ error: "You can only review completed orders" }, { status: 400 });
  if (db.reviews.find((r) => r.orderId === orderId)) return NextResponse.json({ error: "Already reviewed" }, { status: 409 });
  if (!rating || rating < 1 || rating > 5) return NextResponse.json({ error: "Rating must be 1–5" }, { status: 400 });
  const review = { id: uid(), orderId, gigId: order.gigId, buyerId: user.id, sellerId: order.sellerId, rating, comment: comment || "", createdAt: nowISO() };
  db.reviews.push(review);
  // update gig + seller averages
  const gigReviews = db.reviews.filter((r) => r.gigId === order.gigId);
  const gig = db.gigs.find((g) => g.id === order.gigId);
  if (gig) { gig.rating = Math.round((gigReviews.reduce((s, r) => s + r.rating, 0) / gigReviews.length) * 10) / 10; gig.ratingCount = gigReviews.length; }
  const sellerReviews = db.reviews.filter((r) => r.sellerId === order.sellerId);
  const seller = db.users.find((u) => u.id === order.sellerId);
  if (seller) { seller.rating = Math.round((sellerReviews.reduce((s, r) => s + r.rating, 0) / sellerReviews.length) * 10) / 10; seller.ratingCount = sellerReviews.length; }
  if (seller) refreshSellerLevel(db, seller);
  saveDB();
  return NextResponse.json({ review }, { status: 201 });
}

export const POST = api(handlePOST);
