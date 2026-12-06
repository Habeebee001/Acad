/** Run on a trusted worker with ClamAV installed and frequently updated signatures. */
import { loadEnvConfig } from "@next/env";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { withDatabase, loadDB, saveDB, database } from "../src/lib/db";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
loadEnvConfig(process.cwd());
const exec = promisify(execFile);
const MAX = 10 * 1024 * 1024;
function mimeMatches(bytes: Buffer, mime: string) {
  if (mime === "application/pdf") return bytes.subarray(0, 5).toString() === "%PDF-";
  if (mime === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (mime === "text/plain") return !bytes.includes(0);
  return bytes[0] === 80 && bytes[1] === 75;
}
async function main() {
  if (!process.env.S3_BUCKET || !process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY) throw new Error("Configure private storage for the scan worker");
  await exec("clamscan", ["--version"]); // fail closed if scanning software is missing
  const storage = new S3Client({ region: process.env.S3_REGION || "auto", endpoint: process.env.S3_ENDPOINT, credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY } });
  const files = await withDatabase(async () => loadDB().uploads.filter(x => x.status === "PENDING_SCAN").slice(0, 10).map(x => ({ ...x })));
  let processed = 0;
  for (const file of files) {
    const directory = await mkdtemp(join(tmpdir(), "acad-scan-"));
    try {
      if (!file.etag) throw new Error("Missing immutable object version");
      const object = await storage.send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: file.key, IfMatch: file.etag }));
      if (object.ETag !== file.etag) throw new Error("Object version mismatch");
      if (!object.Body) throw new Error("Missing file body");
      let size = 0;
      const limit = new Transform({ transform(chunk, _encoding, callback) { size += chunk.length; callback(size > MAX ? new Error("File exceeds size limit") : null, chunk); } });
      const destination = join(directory, "upload");
      await pipeline(object.Body as any, limit, createWriteStream(destination, { mode: 0o600 }));
      let clean = size === file.size && mimeMatches(await readFile(destination), file.mime);
      if (clean) {
        try { await exec("clamscan", ["--no-summary", "--max-filesize=10M", "--max-scansize=50M", "--alert-exceeds-max=yes", destination], { timeout: 60000 }); }
        catch (error: any) { if (error.code === 1) clean = false; else throw error; }
      }
      await withDatabase(async () => { const row = loadDB().uploads.find(x => x.id === file.id && x.status === "PENDING_SCAN" && x.etag === file.etag); if (row) { row.status = clean ? "CLEAN" : "REJECTED"; row.scannedAt = new Date().toISOString(); saveDB(); } });
      processed++;
    } catch { console.error(JSON.stringify({ event: "file_scan_failed", id: file.id })); }
    finally { await rm(directory, { recursive: true, force: true }); }
  }
  console.log(JSON.stringify({ processed }));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => database().close());
