import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB, uid, nowISO } from "@/lib/db";
import { allowedTypes, MAX_UPLOAD, uploadUrl } from "@/lib/storage";
import { z } from "zod";
export const POST = api(async req => {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Log in first" }, { status: 401 });
  const input = z.object({ name: z.string().min(1).max(160).regex(/^[\w .()-]+$/), size: z.number().int().positive().max(MAX_UPLOAD), mime: z.enum(allowedTypes) }).parse(await req.json());
  const id = uid(), key = `private/${user.id}/${id}`;
  const url = await uploadUrl(key, input.mime);
  loadDB().uploads.push({ id, key, ownerId: user.id, ...input, status: "UPLOADING", createdAt: nowISO() }); saveDB();
  return Response.json({ id, url, requiredHeaders: { "Content-Type": input.mime, "If-None-Match": "*" }, expiresIn: 300 });
});
export const GET = api(async () => {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Log in first" }, { status: 401 });
  return Response.json({ files: loadDB().uploads.filter(x => x.ownerId === user.id && x.kind !== "GIG_IMAGE").slice(-50).map(({ key, ...file }) => file) });
});
