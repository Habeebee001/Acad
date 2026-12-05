import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB, addTransaction, nowISO } from "@/lib/db";
import { z } from "zod";
export const GET = api(async () => {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Log in first" }, { status: 401 });
  return Response.json({ withdrawals: loadDB().withdrawals.filter(x => x.userId === user.id) });
});
export const POST = api(async req => {
  const user = await getSessionUser();
  if (!user || user.role === "BUYER" || !user.isVerified) return Response.json({ error: "Verified seller required" }, { status: 403 });
  if (!(user as any).payoutsEnabled) return Response.json({ error: "Complete supported-country payout onboarding first" }, { status: 400 });
  const { amount, requestId } = z.object({ amount: z.number().int().min(10).max(10000), requestId: z.string().uuid() }).parse(await req.json());
  const db = loadDB(), id = `${user.id}:${requestId}`;
  if (db.withdrawals.some(x => x.id === id)) return Response.json({ message: "Withdrawal already requested" });
  const clearedEarnings = db.transactions.filter(x => x.userId === user.id && x.type === "CLEARANCE").reduce((s, x) => s + x.amount, 0);
  const reserved = db.withdrawals.filter(x => x.userId === user.id && x.status !== "REJECTED").reduce((s, x) => s + x.amount, 0);
  if (amount > user.balance || amount > clearedEarnings - reserved) return Response.json({ error: "Insufficient cleared earnings" }, { status: 400 });
  addTransaction(db, user.id, "PAYOUT_HOLD", -amount, "Withdrawal awaiting admin review", id);
  db.withdrawals.push({ id, userId: user.id, amount, destination: (user as any).stripeAccountId, status: "REQUESTED", createdAt: nowISO() }); saveDB();
  return Response.json({ message: "Withdrawal requested. Funds reserved pending review." });
});
