import { database, migrate } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET() {
  try { await migrate(); await database().execute("SELECT 1"); return Response.json({ status: "ok" }); }
  catch { return Response.json({ status: "unavailable" }, { status: 503 }); }
}
