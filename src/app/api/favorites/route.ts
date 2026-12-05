import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB, saveDB, uid, nowISO } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

async function handleGET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const db = loadDB();
  const favs = db.favorites.filter((f) => f.userId === user.id).map((f) => db.gigs.find((g) => g.id === f.gigId)).filter(Boolean);
  return NextResponse.json({ gigs: favs });
}
async function handlePOST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const { gigId } = await req.json();
  const db = loadDB();
  const existing = db.favorites.find((f) => f.userId === user.id && f.gigId === gigId);
  if (existing) { db.favorites = db.favorites.filter((f) => f.id !== existing.id); saveDB(); return NextResponse.json({ favorited: false }); }
  db.favorites.push({ id: uid(), userId: user.id, gigId, createdAt: nowISO() }); saveDB();
  return NextResponse.json({ favorited: true });
}

export const GET = api(handleGET);
export const POST = api(handlePOST);
