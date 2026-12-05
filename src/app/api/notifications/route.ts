import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB, saveDB } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
async function handleGET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ notifications: [] });
  const db = loadDB();
  return NextResponse.json({ notifications: db.notifications.filter((n) => n.userId === user.id).slice(0, 20) });
}
async function handlePATCH() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const db = loadDB();
  db.notifications.filter((n) => n.userId === user.id).forEach((n) => (n.isRead = true));
  saveDB();
  return NextResponse.json({ ok: true });
}

export const GET = api(handleGET);
export const PATCH = api(handlePATCH);
