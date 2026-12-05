import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { loadDB, type User } from "./db";

function secret() {
  if (process.env.NODE_ENV === "production" && process.env.ACAD_DEMO !== "true" && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) throw new Error("A strong JWT_SECRET is required");
  return new TextEncoder().encode(process.env.JWT_SECRET || "acad-local-development-only-secret-32chars");
}
export const COOKIE = "acad_token";

export async function hashPassword(pw: string) { return bcrypt.hash(pw, 10); }
export async function verifyPassword(pw: string, hash: string) { return bcrypt.compare(pw, hash); }

export async function signToken(user: User) {
  return new SignJWT({ sub: user.id, email: user.email, role: user.role, version: user.tokenVersion || 0 })
    .setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("7d").sign(secret());
}

export async function verifyToken(token: string) {
  try { const { payload } = await jwtVerify(token, secret()); return payload; } catch { return null; }
}

export async function getSessionUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload?.sub) return null;
  const db = loadDB();
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user || user.suspended || (user.tokenVersion || 0) !== (payload.version || 0)) return null;
  return user;
}

export function publicUser(u: User) {
  const { passwordHash, ...rest } = u;
  return rest;
}
