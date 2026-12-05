import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
async function handleGET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const db = loadDB();
  const disputes = user.role === "ADMIN" ? db.disputes : db.disputes.filter((d) => {
    const o = db.orders.find((x) => x.id === d.orderId);
    return o && (o.buyerId === user.id || o.sellerId === user.id);
  });
  return NextResponse.json({ disputes });
}

export const GET = api(handleGET);
