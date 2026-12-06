import {currentFeePolicy} from "@/lib/fee-policy";
import { requireApprovedImages } from "@/lib/gig-publishing";
import { refreshSellerLevel } from "@/lib/seller-levels";
import { z } from "zod";
import { gigSchema } from "@/lib/validation";
import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB, saveDB } from "@/lib/db";
import { getSessionUser, publicUser } from "@/lib/auth";

async function handleGET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const db = loadDB();
  const gig = db.gigs.find((g) => g.id === id);
  if (!gig || gig.status !== "ACTIVE") return NextResponse.json({ error: "Gig not found" }, { status: 404 });
  gig.views += 1; saveDB();
  const seller = db.users.find((u) => u.id === gig.sellerId);
  const reviews = db.reviews.filter((r) => r.gigId === gig.id).map((r) => ({ ...r, buyer: db.users.filter((u) => u.id === r.buyerId).map((u) => ({ id: u.id, name: u.name }))[0] }));
  const sellerGigs = db.gigs.filter((g) => g.sellerId === gig.sellerId && g.id !== gig.id && g.status === "ACTIVE").slice(0, 3);
  return NextResponse.json({ gig, feePolicy:currentFeePolicy(db), seller: seller ? { id: seller.id, name: seller.name, username: seller.username, bio: seller.bio, country: seller.country, languages: seller.languages, skills: seller.skills, sellerLevel: seller.sellerLevel, rating: seller.rating, ratingCount: seller.ratingCount, isOnline: seller.isOnline, isVerified: seller.isVerified, memberSince: seller.memberSince } : null, reviews, sellerGigs });
}

async function handlePATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const db = loadDB();
  const gig = db.gigs.find((g) => g.id === id);
  if (!gig || gig.status === "DELETED") return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (gig.sellerId !== user.id && user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = gigSchema.partial().extend({ status: z.enum(["ACTIVE", "PAUSED", "ARCHIVED"]).optional() }).strict().parse(await req.json());
  if (body.status === "ACTIVE" && gig.status !== "ACTIVE") {
    const owner = db.users.find(u => u.id === gig.sellerId);
    if (!owner || owner.suspended || (gig.moderationHold && user.role !== "ADMIN")) return NextResponse.json({ error: "This listing requires admin review before activation" }, { status: 403 });
    const progress = refreshSellerLevel(db, owner);
    if ((gig.status === "ARCHIVED" && progress.availableSlots === 0) || progress.activeGigCount >= progress.level.gigLimit || progress.gigCount > progress.level.gigLimit) return NextResponse.json({ error: "Your gig limit has been reached. Archive excess gigs first.", code: "GIG_LIMIT_REACHED" }, { status: 409 });
    if (user.role === "ADMIN") gig.moderationHold = false;
  }
  if (body.images) requireApprovedImages(db, body.images, gig.sellerId);
  Object.assign(gig, body, { updatedAt: new Date().toISOString() });
  saveDB();
  return NextResponse.json({ gig });
}

async function handleDELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const db = loadDB();
  const idx = db.gigs.findIndex((g) => g.id === id);
  if (idx < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (db.gigs[idx].sellerId !== user.id && user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  db.gigs[idx].status = "DELETED"; db.gigs[idx].updatedAt = new Date().toISOString(); saveDB();
  return NextResponse.json({ ok: true });
}

export const GET = api(handleGET);
export const PATCH = api(handlePATCH);
export const DELETE = api(handleDELETE);
