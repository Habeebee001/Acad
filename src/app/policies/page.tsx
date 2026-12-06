import { SELLER_LEVELS } from "@/lib/seller-levels";

export default function Policies() {
  const sections = [
    [" Escrow & Payments Policy", "Orders reserve wallet credit until delivery is accepted, auto-completed, or resolved through cancellation or dispute. This is an internal order ledger, not a representation of licensed escrow services. Buyer service fees and seller commission are shown with the current fee policy and at checkout. Initial defaults are 5% (minimum $2) for buyers and 20% for sellers. Authorized fee changes apply to new orders only; agreed order fees remain unchanged. Seller commission is deducted on completion. Seller funds clear 14 days after completion. Cancellation before delivery = full refund to buyer."],
    [" Delivery & Revisions", "Sellers must deliver by the agreed due date. Each package includes a set number of revisions (Basic 1, Standard 2, Premium 4 by default). Buyers can request revisions after each delivery until the limit is reached. After the limit, buyers may accept the delivery or open a dispute."],
    [" Late Delivery", "Orders past due date are flagged LATE. Repeated lateness may lead to moderation. Buyers may cancel late orders for a full refund."],
    [" Auto-Completion", "If a buyer does not respond within 3 days of delivery, the order auto-completes and escrow is released to the seller."],
    [" Disputes & Resolution Center", "Either party may open a dispute. Escrow is frozen while Acad reviews (target 48 hours). Admins resolve by refunding the buyer or releasing to the seller. Abusive disputes may lead to account suspension."],
    [" Reviews", "Only buyers with completed orders can review. Reviews cannot be edited or deleted after submission. Sellers cannot review buyers. Fake reviews are prohibited and result in suspension."],
    [" Academic Integrity", "Acad is a study-support marketplace. Work delivered must be used as a guide/reference and submitted in compliance with your institution's academic integrity policy. Sellers must produce original work and must not guarantee grades. Plagiarism is grounds for refund and suspension."],
    [" Confidentiality", "All messages, files and personal data shared in orders are confidential and must not be shared outside the order."],
    [" Seller Levels", SELLER_LEVELS.map(l => `${l.name}: up to ${l.gigLimit} gigs; ${l.orders} completed orders, ${l.clients} unique buyers, $${l.sales} completed sales, ${l.rating} average verified-order rating and ${l.days} days on Acad${l.manual ? "; admin approval required" : ""}.`).join(" ") + " Active, paused and draft gigs count toward the limit; archived gigs do not. Eligibility is recalculated from completed orders and their reviews. If your level decreases, excess active gigs are paused, not deleted."],
  ];
  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <h1 className="text-4xl font-extrabold">Acad Policies</h1>
      <p className="text-gray-500 mt-2">Proposed Acad marketplace rules. Demo fees and simulated payments are not production financial services.</p>
      <div className="space-y-5 mt-8">
        {sections.map(([t, b]) => (
          <div key={t} className="card p-6"><h2 className="font-bold text-lg">{t}</h2><p className="text-gray-700 mt-2 text-sm leading-relaxed">{b}</p></div>
        ))}
      </div>
    </div>
  );
}
