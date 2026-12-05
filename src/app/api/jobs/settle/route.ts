import { api } from "@/lib/api";
import { authorizedJob, settleOrders } from "@/lib/jobs";
export const POST = api(async req => authorizedJob(req) ? Response.json(settleOrders()) : Response.json({ error: "Unauthorized" }, { status: 401 }));
export const GET = POST;
