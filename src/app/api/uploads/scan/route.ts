import { api } from "@/lib/api";
import { loadDB, saveDB } from "@/lib/db";
import { z } from "zod";
import { timingSafeEqual } from "node:crypto";
export const POST = api(async req => {
  const expected = `Bearer ${process.env.UPLOAD_SCANNER_SECRET || ""}`, actual = req.headers.get("authorization") || "";
  if (!process.env.UPLOAD_SCANNER_SECRET || Buffer.byteLength(actual) !== Buffer.byteLength(expected) || !timingSafeEqual(Buffer.from(expected), Buffer.from(actual))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const input = z.object({ id: z.string().uuid(), etag: z.string().min(1).max(200), clean: z.boolean() }).parse(await req.json());
  const file = loadDB().uploads.find(x => x.id === input.id && x.status === "PENDING_SCAN" && x.etag === input.etag);
  if (!file) return Response.json({ error: "Pending file/version not found" }, { status: 404 });
  file.status = input.clean ? "CLEAN" : "REJECTED"; file.scannedAt = new Date().toISOString(); saveDB();
  return Response.json({ status: file.status });
});
