import { api } from "@/lib/api";
import { z } from "zod";
import { password } from "@/lib/validation";
import { loadDB, saveDB } from "@/lib/db";
import { hashToken } from "@/lib/email";
import { hashPassword } from "@/lib/auth";
export const POST = api(async req => {
  const input = z.object({ token: z.string().length(64), password }).parse(await req.json());
  const db = loadDB();
  const token = db.authTokens.find(x => x.hash === hashToken(input.token) && x.purpose === "reset" && Date.parse(x.expiresAt) > Date.now());
  const user = token && db.users.find(x => x.id === token.userId);
  if (!user) return Response.json({ error: "Invalid or expired reset link" }, { status: 400 });
  user.passwordHash = await hashPassword(input.password);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  db.authTokens = db.authTokens.filter(x => x.userId !== user.id || x.purpose !== "reset");
  saveDB();
  return Response.json({ message: "Password changed. Log in with your new password." });
});
