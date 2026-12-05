import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB } from "@/lib/db";
import { refreshSellerLevel, SELLER_LEVELS } from "@/lib/seller-levels";
export const GET = api(async () => {
  const user = await getSessionUser();
  if (!user || !["SELLER", "ADMIN"].includes(user.role)) return Response.json({ error: "Seller account required" }, { status: 403 });
  const progress = refreshSellerLevel(loadDB(), user); saveDB();
  return Response.json({ ...progress, levels: SELLER_LEVELS });
});
