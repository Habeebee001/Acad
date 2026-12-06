import { placeOrder } from "@/lib/order-placement";
import { requireOwnedFiles } from "@/lib/storage";
import { orderSchema } from "@/lib/validation";
import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB, saveDB, uid, nowISO, buyerServiceFee, notify, addTransaction, releaseEscrow } from "@/lib/db";
import { getSessionUser, publicUser } from "@/lib/auth";

// GET: list orders (buyer sees own purchases, seller sees own sales, admin sees all)
async function handleGET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const db = loadDB();
  let orders = db.orders;
  if (user.role !== "ADMIN") orders = orders.filter(o => o.buyerId === user.id || o.sellerId === user.id);
  const enriched = orders.map((o) => ({
    ...o,
    gig: db.gigs.find((g) => g.id === o.gigId),
    buyer: db.users.filter((u) => u.id === o.buyerId).map((u) => ({ id: u.id, name: u.name }))[0],
    seller: db.users.filter((u) => u.id === o.sellerId).map((u) => ({ id: u.id, name: u.name }))[0],
  }));
  return NextResponse.json({ orders: enriched });
}

// POST: create order -> escrow hold (buyer balance debited, held by Acad)
async function handlePOST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const { gigId, packageTier, extras, requirements, requirementFiles, feePolicyVersion } = orderSchema.parse(await req.json());
  const db = loadDB();
  const gig = db.gigs.find((g) => g.id === gigId);
  if (!gig) return NextResponse.json({ error: "Gig not found" }, { status: 404 });
  if (gig.sellerId === user.id) return NextResponse.json({ error: "You cannot order your own gig" }, { status: 400 });
  if (gig.status !== "ACTIVE" || !gig.packages[packageTier]) return NextResponse.json({ error: "Package unavailable" }, { status: 400 });
  if (!user.isVerified && process.env.ACAD_DEMO !== "true") return NextResponse.json({ error: "Verify your email before ordering" }, { status: 403 });
  const pkg = gig.packages[packageTier];
  if (!Array.isArray(extras) || extras.some((e: any) => !gig.extras.some((x) => x.name === e.name && x.price === e.price))) return NextResponse.json({ error: "Invalid extras" }, { status: 400 });
  const extrasTotal = extras.reduce((s: number, e: any) => s + e.price, 0);
  if (new Set(extras.map(e => e.name)).size !== extras.length) return NextResponse.json({ error: "Duplicate extras" }, { status: 400 });
  const order = placeOrder(user, gig, { name: pkg.name, price: pkg.price, extrasTotal, deliveryDays: pkg.deliveryDays, revisions: pkg.revisions, packageTier, requirements: requirements || gig.requirements, files: requirementFiles, feePolicyVersion });
  return NextResponse.json({ order }, { status: 201 });
}


export const GET = api(handleGET);
export const POST = api(handlePOST);
