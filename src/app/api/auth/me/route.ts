import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { getSessionUser, publicUser } from "@/lib/auth";
async function handleGET() {
  const u = await getSessionUser();
  if (!u) return NextResponse.json({ user: null });
  return NextResponse.json({ user: publicUser(u) });
}

export const GET = api(handleGET);
