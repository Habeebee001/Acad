import { loadEnvConfig } from "@next/env";
import { withDatabase, loadDB, saveDB, uid, nowISO, database } from "../src/lib/db";
import { hashPassword } from "../src/lib/auth";
import { email, password } from "../src/lib/validation";
async function main() {
  const address = email.parse(process.env.ADMIN_EMAIL), pw = password.parse(process.env.ADMIN_INITIAL_PASSWORD);
  const passwordHash = await hashPassword(pw);
  await withDatabase(async () => {
    const db = loadDB();
    if (db.users.some(x => x.email === address)) throw new Error("Account already exists; no role changes made");
    const time = nowISO();
    db.users.push({ id: uid(), email: address, passwordHash, name: "Acad Administrator", username: `admin_${uid().slice(0, 8)}`, role: "ADMIN", avatar: "", bio: "", country: "", languages: ["English"], skills: [], sellerLevel: "—", rating: 0, ratingCount: 0, balance: 0, earnings: 0, pendingClearance: 0, isOnline: false, isVerified: true, memberSince: time, createdAt: time, updatedAt: time }); saveDB();
  });
  console.log("Administrator created. Remove ADMIN_INITIAL_PASSWORD from the environment.");
}
loadEnvConfig(process.cwd());
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => database().close());
