import { authorizedJob } from "@/lib/jobs";
import { withDatabase, loadDB, saveDB } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (!authorizedJob(req)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return Response.json({ error: "Email provider is not configured" }, { status: 503 });
  const items = await withDatabase(async () => {
    const items = loadDB().outbox.filter(x => x.attempts < 5 && (x.status === "PENDING" || (x.status === "SENDING" && x.leaseUntil < Date.now()))).slice(0, 10);
    items.forEach(x => { x.status = "SENDING"; x.leaseUntil = Date.now() + 120000; x.attempts++; }); saveDB();
    return items.map(x => ({ ...x }));
  });
  let sent = 0;
  for (const item of items) {
    let ok = false;
    try {
      const result = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": `acad-email-${item.id}` }, body: JSON.stringify({ from: process.env.EMAIL_FROM, to: item.to, subject: item.subject, text: item.text }), signal: AbortSignal.timeout(10000) });
      ok = result.ok;
    } catch { /* Retry from outbox on next job */ }
    await withDatabase(async () => { const row = loadDB().outbox.find(x => x.id === item.id); if (row) { row.status = ok ? "SENT" : "PENDING"; saveDB(); } });
    if (ok) sent++;
  }
  return Response.json({ attempted: items.length, sent });
}
