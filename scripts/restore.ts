import { loadEnvConfig } from "@next/env";
import { withDatabase, loadDB, saveDB, collections, database } from "../src/lib/db";
import { createDecipheriv } from "node:crypto";
import { readFile } from "node:fs/promises";
loadEnvConfig(process.cwd());
async function main() {
  const key = process.env.BACKUP_ENCRYPTION_KEY || "", source = process.env.ACAD_BACKUP_FILE;
  if (!/^[a-f0-9]{64}$/i.test(key) || !source) throw new Error("Set BACKUP_ENCRYPTION_KEY and ACAD_BACKUP_FILE");
  const payload = JSON.parse(await readFile(source, "utf8"));
  if (payload.version !== 1) throw new Error("Unsupported backup version");
  const cipher = createDecipheriv("aes-256-gcm", Buffer.from(key, "hex"), Buffer.from(payload.iv, "hex"));
  cipher.setAuthTag(Buffer.from(payload.tag, "hex"));
  const input = JSON.parse(Buffer.concat([cipher.update(Buffer.from(payload.data, "base64")), cipher.final()]).toString("utf8"));
  await withDatabase(async () => {
    const db = loadDB();
    if (collections.some(table => db[table].length)) throw new Error("Restore only to an empty database; never overwrite a live database");
    if (input.offers === undefined) input.offers = []; // Snapshots made before custom offers were introduced.
    for (const table of collections) { if (!Array.isArray(input[table])) throw new Error(`Missing collection ${table}`); (db[table] as any[]) = input[table]; }
    // Invalidate all existing sessions after recovery.
    db.users.forEach(u => u.tokenVersion = (u.tokenVersion || 0) + 1);
    saveDB();
  });
  console.log("Snapshot restored. Reconcile provider activity and test before redirecting traffic.");
}
main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => database().close());
