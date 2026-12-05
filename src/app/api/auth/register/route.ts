import { issueAuthToken } from "@/lib/email";
import { registerSchema } from "@/lib/validation";
import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { loadDB, saveDB, uid, nowISO } from "@/lib/db";
import { hashPassword, signToken, publicUser, COOKIE } from "@/lib/auth";

async function handlePOST(req: Request) {
  const { name, email, password, role, username } = registerSchema.parse(await req.json());
  if (!name || !email || !password) return NextResponse.json({ error: "Name, email and password required" }, { status: 400 });
  if (password.length < 6) return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
  const db = loadDB();
  if (db.users.find((u) => u.email.toLowerCase() === email.toLowerCase()))
    return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
  const t = nowISO();
  const user = {
    id: uid(), email: email.toLowerCase(), passwordHash: await hashPassword(password),
    name, username: username || `user_${uid().slice(0, 8)}`,
    role: role === "SELLER" ? "SELLER" : "BUYER", avatar: "", bio: "", country: "",
    languages: ["English"], skills: [], sellerLevel: "New Seller", rating: 0, ratingCount: 0,
    balance: process.env.ACAD_DEMO === "true" ? 100 : 0, earnings: 0, pendingClearance: 0, isOnline: true, isVerified: false,
    memberSince: t, createdAt: t, updatedAt: t,
  } as any;
  if (db.users.some(u => u.username.toLowerCase() === user.username.toLowerCase())) return NextResponse.json({ error: "Username already in use" }, { status: 409 });
  db.users.push(user); saveDB();
  issueAuthToken(user.id, "verify");
  const token = await signToken(user);
  (await cookies()).set(COOKIE, token, { httpOnly: true, path: "/", maxAge: 60 * 60 * 24 * 7, sameSite: "lax", secure: process.env.NODE_ENV === "production" && process.env.ACAD_DEMO !== "true" });
  return NextResponse.json({ user: publicUser(user), welcomeBonus: user.balance });
}

export const POST = api(handlePOST);
