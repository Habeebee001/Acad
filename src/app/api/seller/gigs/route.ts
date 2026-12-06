import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB } from "@/lib/db";
import { refreshSellerLevel } from "@/lib/seller-levels";
export const GET = api(async () => {
  const user = await getSessionUser();
  if (!user || !["SELLER", "ADMIN"].includes(user.role)) return Response.json({ error: "Seller account required" }, { status: 403 });
  const db = loadDB(), progress = refreshSellerLevel(db, user); saveDB();
  return Response.json({ gigs: db.gigs.filter(g => g.sellerId === user.id && g.status !== "DELETED").sort((a, b) => b.createdAt.localeCompare(a.createdAt)), progress });
});
