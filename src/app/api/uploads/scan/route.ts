import { api } from "@/lib/api";
import { loadDB, saveDB } from "@/lib/db";
import { z } from "zod";
import { timingSafeEqual } from "node:crypto";
export const POST = api(async req => {
  const expected = `Bearer ${process.env.UPLOAD_SCANNER_SECRET || ""}`, actual = req.headers.get("authorization") || "";
  if (!process.env.UPLOAD_SCANNER_SECRET || actual.length !== expected.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(actual))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const input = z.object({ id: z.string().uuid(), etag: z.string(), clean: z.boolean() }).parse(await req.json());
  const file = loadDB().uploads.find(x => x.id === input.id && x.status === "PENDING_SCAN" && x.etag === input.etag);
  if (!file) return Response.json({ error: "Pending file/version not found" }, { status: 404 });
  file.status = input.clean ? "CLEAN" : "REJECTED"; saveDB();
  return Response.json({ status: file.status });
});
