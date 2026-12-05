import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB, nowISO } from "@/lib/db";
import { stripe } from "@/lib/payments";
import { z } from "zod";
export const POST = api(async req => {
  const user = await getSessionUser();
  if (!user || !user.isVerified) return Response.json({ error: "Verify your email before paying" }, { status: 403 });
  if (!process.env.APP_URL) return Response.json({ error: "APP_URL must be configured" }, { status: 503 });
  const input = z.object({ amount: z.number().int().min(5).max(10000), requestId: z.string().uuid() }).parse(await req.json());
  const db = loadDB(), id = `${user.id}:${input.requestId}`;
  const existing = db.paymentIntents.find(x => x.id === id);
  if (existing) return Response.json({ url: existing.url });
  const session = await stripe("checkout/sessions", {
    mode: "payment", success_url: `${process.env.APP_URL}/dashboard?payment=processing`, cancel_url: `${process.env.APP_URL}/dashboard?payment=cancelled`,
    customer_email: user.email, "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(input.amount * 100), "line_items[0][price_data][product_data][name]": "Acad wallet credit", "line_items[0][quantity]": "1", "metadata[intentId]": id,
  }, `checkout-${id}`);
  db.paymentIntents.push({ id, userId: user.id, amountCents: input.amount * 100, currency: "usd", sessionId: session.id, status: "PENDING", url: session.url, createdAt: nowISO() }); saveDB();
  return Response.json({ url: session.url });
});
