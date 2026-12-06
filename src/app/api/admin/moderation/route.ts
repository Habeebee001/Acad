import { sellerProgress, refreshSellerLevel } from "@/lib/seller-levels";
import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB, nowISO, uid, addTransaction, withDatabase } from "@/lib/db";
import { stripe } from "@/lib/payments";
import { z } from "zod";
export const GET = api(async () => {
  const user = await getSessionUser();
  if (user?.role !== "ADMIN") return Response.json({ error: "Admin only" }, { status: 403 });
  const db = loadDB();
  return Response.json({ topRatedCandidates: db.users.filter(u => u.role === "SELLER").map(u => ({ id: u.id, name: u.name, ...sellerProgress(db, u) })).filter(u => u.topRatedEligible || u.topRatedApproved), suspendedUsers: db.users.filter(x => x.suspended).map(x => ({ id: x.id, name: x.name })), reports: db.reports, auditLogs: db.auditLogs.slice(-100).reverse(), withdrawals: db.withdrawals, mail: { pending: db.outbox.filter(x => x.status !== "SENT").length }, filesAwaitingScan: db.uploads.filter(x => x.status === "PENDING_SCAN").length });
});
const preparePatch = api(async req => {
  const admin = await getSessionUser();
  if (admin?.role !== "ADMIN") return Response.json({ error: "Admin only" }, { status: 403 });
  const { action, id, reason } = z.object({ action: z.enum(["suspend", "reinstate", "pause_gig", "resolve_report", "approve_withdrawal", "reject_withdrawal", "approve_top_rated", "revoke_top_rated"]), id: z.string().min(1).max(150), reason: z.string().trim().min(5).max(2000) }).parse(await req.json());
  const db = loadDB();
  if (["approve_top_rated", "revoke_top_rated"].includes(action)) {
    const seller = db.users.find(u => u.id === id && u.role === "SELLER");
    if (!seller) return Response.json({ error: "Seller not found" }, { status: 404 });
    if (action === "approve_top_rated" && !sellerProgress(db, seller).topRatedEligible) return Response.json({ error: "Seller has not met the Top Rated requirements" }, { status: 409 });
    seller.topRatedApprovedAt = action === "approve_top_rated" ? nowISO() : null;
    refreshSellerLevel(db, seller);
  } else if (["suspend", "reinstate"].includes(action)) {
    const user = db.users.find(x => x.id === id && x.role !== "ADMIN");
    if (!user) return Response.json({ error: "User not found or protected admin" }, { status: 404 });
    user.suspended = action === "suspend"; user.tokenVersion = (user.tokenVersion || 0) + 1;
    if (user.suspended) db.gigs.filter(x => x.sellerId === id && x.status !== "DELETED").forEach(x => x.status = "PAUSED");
  } else if (action === "pause_gig") {
    const gig = db.gigs.find(x => x.id === id);
    if (!gig || gig.status === "DELETED") return Response.json({ error: "Gig not found" }, { status: 404 });
    gig.status = "PAUSED"; gig.moderationHold = true;
  } else if (action === "resolve_report") {
    const report = db.reports.find(x => x.id === id);
    if (!report) return Response.json({ error: "Report not found" }, { status: 404 });
    report.status = "RESOLVED"; report.resolution = reason;
  } else {
    const withdrawal = db.withdrawals.find(x => x.id === id && (x.status === "REQUESTED" || (action === "approve_withdrawal" && x.status === "PROCESSING")));
    if (!withdrawal) return Response.json({ error: "Pending withdrawal not found" }, { status: 404 });
    if (action === "reject_withdrawal") { withdrawal.status = "REJECTED"; addTransaction(db, withdrawal.userId, "PAYOUT_REFUND", withdrawal.amount, "Withdrawal rejected", withdrawal.id); }
    else {
      const seller = db.users.find(x => x.id === withdrawal.userId);
      if (!seller || seller.suspended || !(seller as any).payoutsEnabled) return Response.json({ error: "Seller is not payout eligible" }, { status: 400 });
      if (withdrawal.status === "PROCESSING" && Date.now() - Date.parse(withdrawal.providerAttemptedAt) > 23 * 3600000) return Response.json({ error: "Provider retry window expired. Manual reconciliation is required; do not submit a new transfer." }, { status: 409 });
      withdrawal.providerAttemptedAt ||= nowISO();
      withdrawal.status = "PROCESSING";
      db.auditLogs.push({ id: uid(), actorId: admin.id, action: "withdrawal_processing", targetId: id, reason, createdAt: nowISO() });
      saveDB();
      // Commit the durable PROCESSING state before making any provider call.
      return Response.json({ preparedTransfer: true, id: withdrawal.id, amount: withdrawal.amount, destination: withdrawal.destination });
    }
  }
  db.auditLogs.push({ id: uid(), actorId: admin.id, action, targetId: id, reason, createdAt: nowISO() }); saveDB();
  return Response.json({ message: "Action recorded" });
});

export async function PATCH(req: Request, context: any) {
  const prepared = await preparePatch(req, context);
  if (!prepared.ok) return prepared;
  const data = await prepared.clone().json();
  if (!data.preparedTransfer) return prepared;
  try {
    const transfer = await stripe("transfers", { amount: String(Math.round(data.amount * 100)), currency: "usd", destination: data.destination, "metadata[withdrawalId]": data.id }, `withdrawal-${data.id}`);
    await withDatabase(async () => {
      const db = loadDB(), withdrawal = db.withdrawals.find(x => x.id === data.id);
      if (withdrawal?.status === "PROCESSING") {
        withdrawal.status = "TRANSFERRED"; withdrawal.providerId = transfer.id;
        db.auditLogs.push({ id: uid(), action: "withdrawal_transferred", targetId: data.id, providerId: transfer.id, createdAt: nowISO() });
        saveDB();
      }
    });
    return Response.json({ message: "Transferred to the connected account. Bank payout is managed by the provider." });
  } catch {
    // Never refund an uncertain external transfer. Retry using the same provider idempotency key.
    return Response.json({ error: "Transfer not confirmed. Funds remain reserved; retry approval or reconcile with the provider. Rejection is locked while processing." }, { status: 502 });
  }
}
