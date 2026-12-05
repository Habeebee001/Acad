import { HttpError } from "./api";
export async function stripe(path: string, fields: Record<string, string>, key: string) {
  if (process.env.ACAD_DEMO === "true") throw new HttpError(503, "Live payments and payouts are disabled in demo mode");
  if (!process.env.STRIPE_SECRET_KEY) throw new HttpError(503, "Live payments are not configured");
  const result = await fetch(`https://api.stripe.com/v1/${path}`, { method: "POST", headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": key }, body: new URLSearchParams(fields), signal: AbortSignal.timeout(3000) });
  const data = await result.json();
  if (!result.ok) throw new HttpError(502, "Payment provider could not process the request");
  return data;
}
