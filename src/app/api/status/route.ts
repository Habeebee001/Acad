import { GET as readiness } from "../health/route";
export const dynamic = "force-dynamic";
// Diagnostic document (HTTP 200 even when a dependency is unavailable).
// Readiness checks must use /api/health, which preserves the failing HTTP status.
export async function GET() {
 const result=await readiness();
 return Response.json({...await result.json(),ready:result.ok},{headers:{"Cache-Control":"no-store"}});
}
