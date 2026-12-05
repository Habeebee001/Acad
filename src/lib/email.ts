import crypto from "node:crypto";
import { loadDB, saveDB, uid, nowISO } from "./db";
export function hashToken(raw: string) { return crypto.createHash("sha256").update(raw).digest("hex"); }
export function queueEmail(userId: string, subject: string, text: string, key?: string) {
  const db = loadDB();
  const user = db.users.find(x => x.id === userId);
  if (!user || (key && db.outbox.some(x => x.key === key))) return;
  db.outbox.push({ id: uid(), key, to: user.email, subject, text, status: "PENDING", attempts: 0, createdAt: nowISO() });
  saveDB();
}
export function issueAuthToken(userId: string, purpose: "verify" | "reset") {
  const db = loadDB();
  db.authTokens = db.authTokens.filter(x => !(x.userId === userId && x.purpose === purpose));
  const raw = crypto.randomBytes(32).toString("hex");
  db.authTokens.push({ id: uid(), userId, purpose, hash: hashToken(raw), expiresAt: new Date(Date.now() + (purpose === "reset" ? 30 : 1440) * 60000).toISOString() });
  const base = process.env.APP_URL || "http://localhost:3000";
  queueEmail(userId, purpose === "reset" ? "Reset your Acad password" : "Verify your Acad email", `${purpose === "reset" ? "Reset your password" : "Verify your email"}: ${base}/account-security?purpose=${purpose}&token=${raw}\nIf you did not request this, ignore this email.`);
  saveDB();
}
