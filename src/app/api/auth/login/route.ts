import { loginSchema } from "@/lib/validation";
import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { loadDB, saveDB } from "@/lib/db";
import { verifyPassword, signToken, publicUser, COOKIE } from "@/lib/auth";

async function handlePOST(req: Request) {
  const { email, password } = loginSchema.parse(await req.json());
  const db = loadDB();
  const user = db.users.find((u) => u.email.toLowerCase() === (email || "").toLowerCase());
  if (!user || !(await verifyPassword(password || "", user.passwordHash)))
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  if (user.suspended) return NextResponse.json({ error: "Account suspended. Contact support." }, { status: 403 });
  user.isOnline = true; saveDB();
  const token = await signToken(user);
  (await cookies()).set(COOKIE, token, { httpOnly: true, path: "/", maxAge: 60 * 60 * 24 * 7, sameSite: "lax", secure: process.env.NODE_ENV === "production" && process.env.ACAD_DEMO !== "true" });
  return NextResponse.json({ user: publicUser(user) });
}

export const POST = api(handlePOST);
