import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB } from "@/lib/db";
import { inspectUpload, MAX_UPLOAD } from "@/lib/storage";
export const POST = api(async (req, ctx) => {
  const user = await getSessionUser();
  const { id } = await ctx.params;
  const file = loadDB().uploads.find(x => x.id === id && x.ownerId === user?.id);
  if (!file) return Response.json({ error: "Not found" }, { status: 404 });
  if (file.status !== "UPLOADING") return Response.json({ status: file.status });
  const result = await inspectUpload(file.key);
  if (!result.ETag || result.ContentLength !== file.size || result.ContentLength! > MAX_UPLOAD || result.ContentType !== file.mime) { file.status = "REJECTED"; saveDB(); return Response.json({ error: "File metadata mismatch" }, { status: 400 }); }
  file.status = "PENDING_SCAN"; file.etag = result.ETag; saveDB();
  return Response.json({ status: file.status, message: "Uploaded. Awaiting security scan before sharing." });
});
