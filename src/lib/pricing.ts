export const BUYER_SERVICE_FEE_RATE = 0.05;
export const BUYER_SERVICE_FEE_MIN = 2;
export function buyerServiceFee(subtotal: number, policy = {buyerRate:BUYER_SERVICE_FEE_RATE,buyerMinimum:BUYER_SERVICE_FEE_MIN}) {
  return Math.max(policy.buyerMinimum, Math.round(subtotal * policy.buyerRate * 100) / 100);
}
