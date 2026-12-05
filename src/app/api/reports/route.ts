import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB, uid, nowISO } from "@/lib/db";
import { z } from "zod";
export const POST = api(async req => {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Log in first" }, { status: 401 });
  const input = z.object({ targetType: z.enum(["gig", "user", "message"]), targetId: z.string().uuid(), reason: z.string().trim().min(10).max(2000) }).parse(await req.json());
  const db = loadDB();
  if (input.targetType === "gig" && !db.gigs.some(x => x.id === input.targetId)) return Response.json({ error: "Gig not found" }, { status: 404 });
  if (input.targetType === "user" && !db.users.some(x => x.id === input.targetId)) return Response.json({ error: "User not found" }, { status: 404 });
  if (input.targetType === "message" && !db.messages.some(x => x.id === input.targetId && [x.senderId, x.receiverId].includes(user.id))) return Response.json({ error: "Message not found" }, { status: 404 });
  const report = { id: uid(), reporterId: user.id, ...input, status: "OPEN", createdAt: nowISO() };
  db.reports.push(report); saveDB();
  return Response.json({ message: "Report submitted for review", id: report.id }, { status: 201 });
});
