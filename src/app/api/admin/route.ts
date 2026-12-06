import {sellerCommission} from "@/lib/fee-policy";
import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB, saveDB, addTransaction, notify, releaseEscrow, uid, nowISO } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

async function handleGET(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Admin only" }, { status: 403 });
  const db = loadDB();
  const page = Math.max(0, Math.min(100000, Number(new URL(req.url).searchParams.get("page")) || 0)) | 0;
  const start = page * 30;
  return NextResponse.json({
    viewer:{id:user.id,name:user.name,email:user.email,isSuperAdmin:user.isSuperAdmin===true},
    page, hasMore: [db.users, db.gigs, db.disputes].some(rows=>rows.length>start+30),
    stats: {
      users: db.users.length, gigs: db.gigs.length, orders: db.orders.length,
      revenue: db.orders.filter((o) => o.status === "COMPLETED").reduce((s, o) => s + o.serviceFee + sellerCommission(o), 0),
      openDisputes: db.disputes.filter((d) => d.status === "OPEN").length,
    },
    users: db.users.slice(start,start+30).map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, balance: u.balance, earnings: u.earnings, rating: u.rating, createdAt: u.createdAt })),
    gigs: db.gigs.slice(start,start+30).map(({id,title,status})=>({id,title,status})), disputes: [...db.disputes].reverse().slice(start,start+30),
  });
}

async function handlePATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Admin only" }, { status: 403 });
  const { action, id, resolution } = await req.json();
  const db = loadDB();
  if (action === "resolve_dispute") {
    const d = db.disputes.find((x) => x.id === id);
    const order = db.orders.find((o) => o.id === d?.orderId);
    if (!d || !order) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (d.status !== "OPEN" || order.status !== "DISPUTED" || !["REFUND_BUYER", "RELEASE_SELLER"].includes(resolution)) return NextResponse.json({ error: "Invalid resolution or already resolved" }, { status: 400 });
    d.status = "RESOLVED"; d.resolution = resolution || "Resolved by admin";
    if (resolution === "REFUND_BUYER") {
      order.status = "CANCELLED"; order.escrowStatus = "REFUNDED";
      addTransaction(db, order.buyerId, "REFUND", order.total, "Dispute resolution: refund to buyer", order.id);
    } else if (resolution === "RELEASE_SELLER") {
      order.status = "COMPLETED"; order.completedAt = new Date().toISOString(); order.escrowStatus = "RELEASED";
      releaseEscrow(db, order);
    }
    notify(db, order.buyerId, "Dispute resolved", `Resolution: ${d.resolution}`, "/orders");
    notify(db, order.sellerId, "Dispute resolved", `Resolution: ${d.resolution}`, "/orders");
  } else if (action === "delete_gig") {
    const gig = db.gigs.find(g => g.id === id); if (gig && gig.status !== "DELETED") { gig.status = "PAUSED"; gig.moderationHold = true; }
  } else if (action === "delete_user") {
    const target = db.users.find(u => u.id === id && u.role !== "ADMIN"); if (target) { target.suspended = true; target.tokenVersion = (target.tokenVersion || 0) + 1; db.gigs.filter(g => g.sellerId === target.id && g.status !== "DELETED").forEach(g => g.status = "PAUSED"); }
  }
  db.auditLogs.push({ id: uid(), actorId: user.id, action, targetId: id, resolution, createdAt: nowISO() });
  saveDB();
  return NextResponse.json({ ok: true });
}

export const GET = api(handleGET, { readOnly: true, tables: ["users","gigs","orders","disputes"] });
export const PATCH = api(handlePATCH);
