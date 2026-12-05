import { api } from "@/lib/api";
import { z } from "zod";
import { loadDB, saveDB } from "@/lib/db";
import { hashToken } from "@/lib/email";
export const POST = api(async req => {
  const raw = z.string().length(64).parse((await req.json()).token);
  const db = loadDB();
  const token = db.authTokens.find(x => x.hash === hashToken(raw) && x.purpose === "verify" && Date.parse(x.expiresAt) > Date.now());
  const user = token && db.users.find(x => x.id === token.userId);
  if (!user) return Response.json({ error: "Invalid or expired verification link" }, { status: 400 });
  user.isVerified = true;
  db.authTokens = db.authTokens.filter(x => x.id !== token.id);
  saveDB();
  return Response.json({ message: "Email verified. You can now place orders." });
});
