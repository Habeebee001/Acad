import { existingPublication, publicationFingerprint, requireApprovedImages } from "@/lib/gig-publishing";
import { z } from "zod";
import { discover, discoverySchema } from "@/lib/discovery";
import { refreshSellerLevel } from "@/lib/seller-levels";
import { gigSchema } from "@/lib/validation";
import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB, saveDB, uid, nowISO } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

async function handleGET(req: Request) {
  const filters = discoverySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  const db = loadDB();
  return NextResponse.json(discover(db.gigs, db.users, filters));
}

async function handlePOST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  if (user.role !== "SELLER" && user.role !== "ADMIN") return NextResponse.json({ error: "Only sellers can create gigs. Switch to seller in your profile." }, { status: 403 });
  const body = gigSchema.parse(await req.json());
  if (!body.title || !body.packages?.length) return NextResponse.json({ error: "Title and at least one package required" }, { status: 400 });
  const db = loadDB();
  const key = z.string().uuid().parse(req.headers.get("Idempotency-Key"));
  const fingerprint = publicationFingerprint(body);
  const existing = existingPublication(db, user.id, key, fingerprint);
  if (existing) return NextResponse.json({ gig: existing, replayed: true });
  requireApprovedImages(db, body.images, user.id);
  const progress = refreshSellerLevel(db, user);
  if (progress.availableSlots === 0) return NextResponse.json({ error: `Your ${progress.level.name} limit is ${progress.level.gigLimit} gigs. Archive a gig or qualify for a higher level.`, code: "GIG_LIMIT_REACHED", limit: progress.level.gigLimit, gigCount: progress.gigCount }, { status: 409 });
  const t = nowISO();
  const gig = {
    id: uid(), publishKey: key, publishFingerprint: fingerprint, sellerId: user.id, title: body.title, category: body.category || "Assignments",
    subcategory: body.subcategory || "", discipline: body.discipline || "Other",
    institutionType: body.institutionType || "University", description: body.description || "",
    tags: body.tags || [], images: body.images || [], packages: body.packages,
    extras: body.extras || [], faqs: body.faqs || [], requirements: body.requirements || "",
    status: "ACTIVE", views: 0, ordersCount: 0, rating: 0, ratingCount: 0, createdAt: t, updatedAt: t,
  };
  db.gigs.push(gig); saveDB();
  return NextResponse.json({ gig }, { status: 201 });
}

export const GET = api(handleGET);
export const POST = api(handlePOST);
