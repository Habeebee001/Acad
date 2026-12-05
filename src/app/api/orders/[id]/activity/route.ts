import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB } from "@/lib/db";
export const GET = api(async (req, ctx) => {
  const user = await getSessionUser(), { id } = await ctx.params;
  const db = loadDB(), order = db.orders.find(x => x.id === id);
  if (!user || !order || (user.role !== "ADMIN" && ![order.buyerId, order.sellerId].includes(user.id))) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ events: db.orderEvents.filter(x => x.orderId === id), files: db.uploads.filter(x => x.orderId === id).map(({ key, ...rest }) => rest) });
});
