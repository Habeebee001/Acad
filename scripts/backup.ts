import { loadEnvConfig } from "@next/env";
import { withDatabase, loadDB, database } from "../src/lib/db";
import { randomBytes, createCipheriv } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
loadEnvConfig(process.cwd());
async function main() {
  const hex = process.env.BACKUP_ENCRYPTION_KEY || "";
  if (!/^[a-f0-9]{64}$/i.test(hex)) throw new Error("Set BACKUP_ENCRYPTION_KEY to a separately stored random 32-byte hex key");
  const snapshot = await withDatabase(async () => JSON.stringify(loadDB()));
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", Buffer.from(hex, "hex"), iv);
  const encrypted = Buffer.concat([cipher.update(snapshot, "utf8"), cipher.final()]);
  const payload = JSON.stringify({ version: 1, iv: iv.toString("hex"), tag: cipher.getAuthTag().toString("hex"), data: encrypted.toString("base64") });
  await mkdir("data/backups", { recursive: true, mode: 0o700 });
  const file = `data/backups/acad-${Date.now()}.enc`;
  await writeFile(file, payload, { mode: 0o600 });
  console.log(`Encrypted snapshot written to ${file}. Transfer it to restricted backup storage and test recovery.`);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => database().close());
