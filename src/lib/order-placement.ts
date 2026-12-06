import { currentFeePolicy } from "./fee-policy";
import { loadDB, saveDB, uid, nowISO, buyerServiceFee, notify, addTransaction, type User, type Gig, type Order } from "./db";
import { requireOwnedFiles } from "./storage";
import { HttpError } from "./api";

// Both package checkout and custom offer acceptance reserve funds through this transaction-local path.
export function placeOrder(buyer: User, gig: Gig, terms: {
  name: string; price: number; extrasTotal?: number; deliveryDays: number; revisions: number;
  packageTier?: number; requirements: string; files?: string[];
  customOfferId?: string; customScope?: string; feePolicyVersion?: string;
}) {
  const db = loadDB();
  const seller = db.users.find(u => u.id === gig.sellerId);
  if (!seller || seller.suspended || buyer.suspended || gig.status !== "ACTIVE") throw new HttpError(409, "This service is no longer available");
  if (buyer.id === gig.sellerId) throw new HttpError(400, "You cannot order your own service");
  if (!buyer.isVerified && process.env.ACAD_DEMO !== "true") throw new HttpError(403, "Verify your email before ordering");
  if (terms.customOfferId && db.orders.some(o => o.customOfferId === terms.customOfferId)) throw new HttpError(409, "An order already exists for this offer");
  const extrasTotal = terms.extrasTotal || 0;
  const subtotal = Math.round((terms.price + extrasTotal) * 100) / 100;
  const policy=currentFeePolicy(db);
  if(terms.feePolicyVersion!==undefined && terms.feePolicyVersion!==policy.version)throw new HttpError(409,"Fees have changed. Refresh the page and review the new total before ordering.");
  const serviceFee = buyerServiceFee(subtotal, policy), total = Math.round((subtotal + serviceFee) * 100) / 100;
  if (buyer.balance < total) throw new HttpError(402, `Insufficient balance. This order requires $${total.toFixed(2)} including fees; your balance is $${buyer.balance.toFixed(2)}.`);
  requireOwnedFiles(terms.files || [], buyer.id);
  const id = uid(), time = nowISO();
  const order: Order = {
    id, gigId: gig.id, buyerId: buyer.id, sellerId: seller.id,
    packageTier: terms.packageTier ?? -1, packageName: terms.name, price: terms.price, extrasTotal,
    feePolicyVersion:policy.version, buyerFeeRate:policy.buyerRate,buyerFeeMinimum:policy.buyerMinimum,sellerCommissionRate:policy.sellerRate,sellerCommission:Math.round(subtotal*policy.sellerRate*100)/100,
    serviceFee, total, status: "QUEUED", requirements: terms.requirements,
    dueDate: new Date(Date.now() + terms.deliveryDays * 86400000).toISOString(),
    deliveredAt: null, completedAt: null, revisionsUsed: 0, revisionsAllowed: terms.revisions,
    deliveryFiles: [], deliveryNote: "", escrowStatus: "HELD", autoCompleteAt: null, createdAt: time, updatedAt: time,
    ...(terms.customOfferId ? { customOfferId: terms.customOfferId, customScope: terms.customScope, customDeliveryDays: terms.deliveryDays } : {}),
  };
  addTransaction(db, buyer.id, "ESCROW_HOLD", -total, `Order reservation: ${terms.name}`, id);
  db.orders.push(order); gig.ordersCount++;
  db.uploads.filter(x => (terms.files || []).includes(x.id)).forEach(x => { x.orderId = id; });
  db.orderEvents.push({ id: uid(), orderId: id, actorId: buyer.id, action: terms.customOfferId ? "custom_offer_accepted" : "created", note: terms.customScope || "", createdAt: time });
  notify(db, seller.id, "New order received", `${buyer.name} ordered: ${terms.name}`, "/orders");
  notify(db, buyer.id, "Order placed", `Your order total of $${total.toFixed(2)} is reserved in your wallet.`, "/orders");
  saveDB();
  return order;
}
