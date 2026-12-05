import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { loadDB, saveDB, addTransaction } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

async function handleGET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const db = loadDB();
  const txs = db.transactions.filter((t) => t.userId === user.id).slice(0, 50);
  return NextResponse.json({ balance: user.balance, earnings: user.earnings, pendingClearance: user.pendingClearance, transactions: txs });
}

// POST: top up (simulated payment — integrate Stripe/Paystack/Flutterwave in production)
async function handlePOST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  if (process.env.ACAD_DEMO !== "true") return NextResponse.json({ error: "Use secure checkout for real payments" }, { status: 403 });
  const { amount } = await req.json();
  const amt = Number(amount);
  if (!Number.isFinite(amt) || !amt || amt < 5 || amt > 10000) return NextResponse.json({ error: "Amount must be between $5 and $10,000" }, { status: 400 });
  const db = loadDB();
  addTransaction(db, user.id, "TOPUP", amt, "Wallet top-up (simulated payment)", null);
  saveDB();
  return NextResponse.json({ balance: db.users.find((u) => u.id === user.id)!.balance });
}

export const GET = api(handleGET);
export const POST = api(handlePOST);
