import { loadEnvConfig } from "@next/env";
import fs from "node:fs";
import { withDatabase, loadDB, saveDB, collections, database } from "../src/lib/db";
async function run() {
  const source = process.env.ACAD_IMPORT_FILE || "data/acad.json";
  const input = JSON.parse(fs.readFileSync(source, "utf8"));
  await withDatabase(async () => {
    const db = loadDB();
    if (collections.some(table => db[table].length)) throw new Error("Import requires an empty destination. Back up and review the source first.");
    for (const table of collections) if (Array.isArray(input[table])) (db[table] as any[]) = input[table];
    if (db.users.some(u => !u.id || !u.email || !u.passwordHash)) throw new Error("Invalid user records");
    saveDB();
  });
  console.log("Imported legacy data. Review historical wallet balances and pending earnings before allowing financial activity.");
}
loadEnvConfig(process.cwd());
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => database().close());
