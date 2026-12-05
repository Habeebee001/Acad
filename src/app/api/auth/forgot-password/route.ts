import { api } from "@/lib/api";
import { email } from "@/lib/validation";
import { loadDB } from "@/lib/db";
import { issueAuthToken } from "@/lib/email";
export const POST = api(async req => {
  const value = email.parse((await req.json()).email);
  const user = loadDB().users.find(u => u.email === value && !u.suspended);
  if (user) issueAuthToken(user.id, "reset");
  return Response.json({ message: "If the account exists, a reset link will be emailed." });
});
