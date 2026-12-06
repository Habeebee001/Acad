import { database, migrate } from "@/lib/db";
import { databaseFailureCode, databaseErrorDetails } from "@/lib/database-status";
import { databaseConfigChecks } from "@/lib/database-config";
export const dynamic = "force-dynamic";
export async function GET() {
 let stage="connection";
 try { await database().execute("SELECT 1");stage="initialization";await migrate();return Response.json({status:"ok"}); }
 catch(error){const code=databaseFailureCode(error);console.error(JSON.stringify({event:"database_health_failed",code,stage,...databaseErrorDetails(error)}));return Response.json({status:"unavailable",code,stage,...databaseErrorDetails(error),configuration:databaseConfigChecks()},{status:503});}
}
