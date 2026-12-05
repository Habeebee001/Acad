import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB } from "@/lib/db";
import { downloadUrl } from "@/lib/storage";
export const GET = api(async (req, ctx) => {
  const user = await getSessionUser(), { id } = await ctx.params;
  const db = loadDB(), file = db.uploads.find(x => x.id === id && x.status === "CLEAN");
  if (!user || !file) return Response.json({ error: "Not found" }, { status: 404 });
  const order = file.orderId && db.orders.find(x => x.id === file.orderId);
  const message = file.messageId && db.messages.find(x => x.id === file.messageId);
  if (file.ownerId !== user.id && user.role !== "ADMIN" && !(order && [order.buyerId, order.sellerId].includes(user.id)) && !(message && [message.senderId, message.receiverId].includes(user.id))) return Response.json({ error: "Forbidden" }, { status: 403 });
  return Response.redirect(await downloadUrl(file.key, file.etag));
});
