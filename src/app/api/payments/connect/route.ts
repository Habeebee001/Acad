import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB } from "@/lib/db";
import { stripe } from "@/lib/payments";
import { z } from "zod";
export const POST = api(async req => {
  const user = await getSessionUser();
  if (!user || !user.isVerified || !["SELLER", "ADMIN"].includes(user.role)) return Response.json({ error: "Verified seller required" }, { status: 403 });
  if (!process.env.APP_URL) return Response.json({ error: "APP_URL is not configured" }, { status: 503 });
  const country = z.string().regex(/^[A-Z]{2}$/).parse((await req.json()).country);
  let account = (user as any).stripeAccountId;
  if (!account) {
    const result = await stripe("accounts", { type: "express", country, email: user.email, "capabilities[transfers][requested]": "true" }, `account-${user.id}`);
    account = result.id; (loadDB().users.find(x => x.id === user.id)! as any).stripeAccountId = account; saveDB();
  }
  const link = await stripe("account_links", { account, refresh_url: `${process.env.APP_URL}/dashboard`, return_url: `${process.env.APP_URL}/dashboard`, type: "account_onboarding" }, `onboarding-${user.id}-${Math.floor(Date.now() / 60000)}`);
  return Response.json({ url: link.url });
});
