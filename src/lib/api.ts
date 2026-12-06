import { NextResponse } from "next/server";
import { randomUUID, createHash } from "node:crypto";
import { ZodError } from "zod";
import { withDatabase, loadDB, saveDB } from "./db";

export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
// Defer external I/O until the database transaction is committed and closed.
export class AfterDatabase { constructor(public run: () => Promise<Response>) {} }
export function api(handler: (req: Request, context: any) => Promise<Response | AfterDatabase>, options: Parameters<typeof withDatabase>[1] = {}) {
  return async (req: Request, context?: any) => {
    const requestId = randomUUID();
    try {
      const url = new URL(req.url);
      if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
        const origin = req.headers.get("origin");
        const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || url.host;
        if ((origin && new URL(origin).host !== host) || req.headers.get("sec-fetch-site") === "cross-site") throw new HttpError(403, "Cross-site request rejected");
        const max = url.pathname === "/api/gig-images" ? 2_900_000 : url.pathname.startsWith("/api/webhooks/") ? 1_000_000 : 100_000;
        if (Number(req.headers.get("content-length") || 0) > max) throw new HttpError(413, "Request too large");
        const reader = req.body?.getReader();
        const chunks: Uint8Array[] = [];
        let size = 0;
        if (reader) {
          while (true) {
            const chunk = await reader.read(); if (chunk.done) break;
            size += chunk.value.byteLength;
            if (size > max) { await reader.cancel(); throw new HttpError(413, "Request too large"); }
            chunks.push(chunk.value);
          }
        }
        const raw = Buffer.concat(chunks).toString("utf8");
        req.text = async () => raw;
        if (!url.pathname.startsWith("/api/webhooks/")) {
          let body: unknown;
          try { body = raw ? JSON.parse(raw) : {}; } catch { throw new HttpError(400, "Invalid JSON"); }
          if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Expected a JSON object");
          req.json = async () => body;
        }
      }
      const prepared = await withDatabase(async () => {
        if(options.readOnly) {
          if(req.method!=="GET") throw new HttpError(405,"Read-only handler");
          return handler(req,context);
        }
        // Set TRUST_PROXY=true only behind a trusted proxy that overwrites this header.
        const ip = process.env.TRUST_PROXY === "true" ? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown" : "local";
        const auth = url.pathname.startsWith("/api/auth/");
        const bucket = Math.floor(Date.now() / 60_000);
        const id = createHash("sha256").update(`${ip}:${auth ? "auth" : "api"}:${bucket}`).digest("hex");
        const db = loadDB();
        const entry = db.rateLimits.find(x => x.id === id);
        const limit = auth ? 30 : 300;
        if (entry && entry.count >= limit) return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429, headers: { "Retry-After": "60" } });
        if (entry) entry.count++; else db.rateLimits.push({ id, count: 1, bucket });
        db.rateLimits = db.rateLimits.filter(x => x.bucket >= bucket - 1);
        saveDB();
        const result = await handler(req, context);
        return result;
      }, options);
      const response = prepared instanceof AfterDatabase ? await prepared.run() : prepared;
      response.headers.set("X-Request-Id", requestId);
      response.headers.set("Cache-Control", "no-store");
      return response;
    } catch (error) {
      if (error instanceof ZodError) return NextResponse.json({ error: error.issues.map(x => `${x.path.join(".")}: ${x.message}`).join("; ") }, { status: 400 });
      if (error instanceof HttpError) return NextResponse.json({ error: error.message }, { status: error.status });
      console.error(JSON.stringify({ event: "request_failed", requestId, path: new URL(req.url).pathname, type: error instanceof Error ? error.name : "Unknown" }));
      return NextResponse.json({ error: "Request failed. Please try again.", requestId }, { status: 500 });
    }
  };
}
