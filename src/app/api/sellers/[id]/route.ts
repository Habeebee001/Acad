import { api } from "@/lib/api";
import { loadDB } from "@/lib/db";
import { sellerProfile } from "@/lib/seller-profile";
export const GET = api(async (_req, ctx) => {
 const { id } = await ctx.params, db = loadDB();
 const seller = db.users.find(u=>u.id === id && u.role !== "BUYER" && !u.suspended);
 if (!seller) return Response.json({error:"Seller not found"}, {status:404});
 return Response.json(sellerProfile(db,seller));
});
