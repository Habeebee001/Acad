import { api } from "@/lib/api";
import crypto from "node:crypto";
import { loadDB, saveDB, addTransaction, nowISO } from "@/lib/db";
export const POST = api(async req => {
  if (!process.env.STRIPE_WEBHOOK_SECRET) return Response.json({ error: "Webhook not configured" }, { status: 503 });
  const raw = await req.text();
  if (Buffer.byteLength(raw) > 1000000) return Response.json({ error: "Too large" }, { status: 413 });
  const parts = (req.headers.get("stripe-signature") || "").split(",").map(x => x.split("="));
  const timestamp = parts.find(x => x[0] === "t")?.[1] || "";
  const expected = crypto.createHmac("sha256", process.env.STRIPE_WEBHOOK_SECRET).update(`${timestamp}.${raw}`).digest("hex");
  if (!/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 || !parts.some(([k, v]) => k === "v1" && /^[a-f0-9]{64}$/.test(v || "") && crypto.timingSafeEqual(Buffer.from(v), Buffer.from(expected)))) return Response.json({ error: "Invalid signature" }, { status: 400 });
  const event = JSON.parse(raw), db = loadDB();
  if (db.paymentEvents.some(x => x.id === event.id)) return Response.json({ received: true });
  const object = event.data.object;
  if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type) && object.payment_status === "paid") {
    const intent = db.paymentIntents.find(x => x.id === object.metadata?.intentId && x.sessionId === object.id);
    if (!intent) return Response.json({ error: "Unknown checkout; retry later" }, { status: 409 });
    if (intent.amountCents !== object.amount_total || intent.currency !== object.currency) return Response.json({ error: "Payment mismatch" }, { status: 400 });
    if (intent.status !== "PAID") { addTransaction(db, intent.userId, "TOPUP", intent.amountCents / 100, "Verified payment", intent.id); intent.status = "PAID"; }
  }
  if (event.type === "account.updated") {
    const user = db.users.find(x => (x as any).stripeAccountId === object.id);
    if (user) (user as any).payoutsEnabled = !!object.payouts_enabled && object.capabilities?.transfers === "active";
  }
  if (["charge.dispute.created", "charge.refunded"].includes(event.type)) {
    // Never silently claw back money already committed to orders. Queue a manual reconciliation incident.
    db.auditLogs.push({ id: `stripe-${event.id}`, action: "PAYMENT_RECONCILIATION_REQUIRED", providerEventId: event.id, type: event.type, createdAt: nowISO() });
  }
  db.paymentEvents.push({ id: event.id, type: event.type, createdAt: nowISO() }); saveDB();
  return Response.json({ received: true });
});
