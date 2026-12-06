import { profileSchema } from "@/lib/validation";
import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB, saveDB } from "@/lib/db";
import { getSessionUser, publicUser } from "@/lib/auth";

async function handlePATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const body = profileSchema.parse(await req.json());
  const db = loadDB();
  const u = db.users.find((x) => x.id === user.id)!;
  const allowed = ["name", "bio", "country", "languages", "skills", "headline", "availability", "portfolio"] as const;
  for (const k of allowed) if (body[k] !== undefined) (u as any)[k] = body[k];
  if (body.role && body.role !== "SELLER") return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  if (body.role === "SELLER" && u.role === "BUYER") u.role = "SELLER";
  u.updatedAt = new Date().toISOString(); saveDB();
  return NextResponse.json({ user: publicUser(u) });
}

export const PATCH = api(handlePATCH);
