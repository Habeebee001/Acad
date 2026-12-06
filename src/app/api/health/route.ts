import { database, migrate } from "@/lib/db";
import { databaseFailureCode, databaseErrorDetails } from "@/lib/database-status";
export const dynamic = "force-dynamic";
export async function GET() {
 try { await migrate(); await database().execute("SELECT 1"); return Response.json({status:"ok"}); }
 catch(error) { const code=databaseFailureCode(error); console.error(JSON.stringify({event:"database_health_failed",code}));return Response.json({status:"unavailable",code,...databaseErrorDetails(error)},{status:503}); }
}
