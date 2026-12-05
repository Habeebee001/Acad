import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { issueAuthToken } from "@/lib/email";
export const POST = api(async () => {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Log in first" }, { status: 401 });
  if (!user.isVerified) issueAuthToken(user.id, "verify");
  return Response.json({ message: "Verification email queued if needed." });
});
