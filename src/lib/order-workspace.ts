export type WorkspaceOrder = { id: string; buyerId: string; sellerId: string; status: string; dueDate?: string | null; autoCompleteAt?: string | null; createdAt?: string; };
export const activeStatuses = ["QUEUED", "IN_PROGRESS", "DELIVERED", "REVISION_REQUESTED", "LATE", "DISPUTED", "PENDING_PAYMENT"];
export function isActiveOrder(o: WorkspaceOrder) { return activeStatuses.includes(o.status); }
export function needsAction(o: WorkspaceOrder, userId: string) {
 return o.buyerId === userId ? o.status === "DELIVERED" : o.sellerId === userId && ["QUEUED", "REVISION_REQUESTED", "LATE"].includes(o.status);
}
export function nextStep(o: WorkspaceOrder, userId: string) {
 const buyer = o.buyerId === userId, seller = o.sellerId === userId;
 if (!buyer && !seller) return "Administrative view. Order actions remain subject to your permissions.";
 switch (o.status) {
  case "QUEUED": return buyer ? "Your order is queued. The seller can now begin work." : "Accept the order to confirm work has started.";
  case "IN_PROGRESS": case "LATE": return buyer ? "Work is underway. Review the requirements and keep in touch with your seller." : "Prepare your delivery and include a clear summary of the work.";
  case "DELIVERED": return buyer ? "Review the delivery and shared files. Accept it or request an available revision." : "Your delivery is with the buyer for review.";
  case "REVISION_REQUESTED": return buyer ? "Your revision request is with the seller." : "Review the buyer’s feedback and submit an updated delivery.";
  case "COMPLETED": return "This order is complete. Delivery history and shared files remain available below.";
  case "CANCELLED": return "This order was cancelled. Check your wallet for the refund record.";
  case "DISPUTED": return "This order is under review. Funds remain held pending resolution.";
  default: return "Check the order status before taking the next step.";
 }
}
export function deadline(o: WorkspaceOrder, now = Date.now()) {
 const review = o.status === "DELIVERED", value = review ? o.autoCompleteAt : o.dueDate;
 if (!isActiveOrder(o) || o.status === "DISPUTED" || !value || !Number.isFinite(Date.parse(value))) return { label: "No active deadline", urgent: false, value: null };
 const hours = (Date.parse(value) - now) / 3600000;
 return { label: review ? hours <= 0 ? "Auto-completion pending" : "Review before auto-completion" : hours <= 0 ? "Delivery overdue" : hours <= 24 ? "Delivery due within 24 hours" : "Delivery deadline", urgent: hours <= 24, value };
}
export function sortWorkspaceOrders<T extends WorkspaceOrder>(orders: T[], userId: string) {
 return [...orders].sort((a,b) => Number(needsAction(b,userId)) - Number(needsAction(a,userId)) || Number(isActiveOrder(b)) - Number(isActiveOrder(a)) || (Date.parse(a.status === "DELIVERED" ? a.autoCompleteAt || "" : a.dueDate || "") || Infinity) - (Date.parse(b.status === "DELIVERED" ? b.autoCompleteAt || "" : b.dueDate || "") || Infinity) || (Date.parse(b.createdAt || "") || 0) - (Date.parse(a.createdAt || "") || 0));
}
