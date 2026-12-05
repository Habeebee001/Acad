import { refreshSellerLevel } from "@/lib/seller-levels";
import { gigSchema } from "@/lib/validation";
import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB, saveDB, uid, nowISO } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

async function handleGET(req: Request) {
  const { searchParams } = new URL(req.url);
  const db = loadDB();
  let gigs = db.gigs.filter((g) => g.status === "ACTIVE");
  const q = (searchParams.get("q") || "").toLowerCase();
  const cat = searchParams.get("category");
  const discipline = searchParams.get("discipline");
  const maxPrice = searchParams.get("maxPrice");
  const sort = searchParams.get("sort") || "recommended";
  if (q) gigs = gigs.filter((g) => (g.title + " " + g.description + " " + g.tags.join(" ")).toLowerCase().includes(q));
  if (cat) gigs = gigs.filter((g) => g.category === cat);
  if (discipline) gigs = gigs.filter((g) => g.discipline === discipline);
  if (maxPrice) gigs = gigs.filter((g) => Math.min(...g.packages.map((p) => p.price)) <= Number(maxPrice));
  if (sort === "price_asc") gigs.sort((a, b) => Math.min(...a.packages.map((p) => p.price)) - Math.min(...b.packages.map((p) => p.price)));
  if (sort === "price_desc") gigs.sort((a, b) => Math.min(...b.packages.map((p) => p.price)) - Math.min(...a.packages.map((p) => p.price)));
  if (sort === "rating") gigs.sort((a, b) => b.rating - a.rating);
  if (sort === "newest") gigs.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const enriched = gigs.map((g) => ({ ...g, seller: db.users.find((u) => u.id === g.sellerId) ? { id: g.sellerId, name: db.users.find((u) => u.id === g.sellerId)!.name, username: db.users.find((u) => u.id === g.sellerId)!.username, rating: db.users.find((u) => u.id === g.sellerId)!.rating, sellerLevel: db.users.find((u) => u.id === g.sellerId)!.sellerLevel, isOnline: db.users.find((u) => u.id === g.sellerId)!.isOnline } : null }));
  return NextResponse.json({ gigs: enriched });
}

async function handlePOST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  if (user.role !== "SELLER" && user.role !== "ADMIN") return NextResponse.json({ error: "Only sellers can create gigs. Switch to seller in your profile." }, { status: 403 });
  const body = gigSchema.parse(await req.json());
  if (!body.title || !body.packages?.length) return NextResponse.json({ error: "Title and at least one package required" }, { status: 400 });
  const db = loadDB();
  const progress = refreshSellerLevel(db, user);
  if (progress.availableSlots === 0) return NextResponse.json({ error: `Your ${progress.level.name} limit is ${progress.level.gigLimit} gigs. Archive a gig or qualify for a higher level.`, code: "GIG_LIMIT_REACHED", limit: progress.level.gigLimit, gigCount: progress.gigCount }, { status: 409 });
  const t = nowISO();
  const gig = {
    id: uid(), sellerId: user.id, title: body.title, category: body.category || "Assignments",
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
