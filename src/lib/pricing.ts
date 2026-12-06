export const BUYER_SERVICE_FEE_RATE = 0.05;
export const BUYER_SERVICE_FEE_MIN = 2;
export function buyerServiceFee(subtotal: number) {
  return Math.max(BUYER_SERVICE_FEE_MIN, Math.round(subtotal * BUYER_SERVICE_FEE_RATE * 100) / 100);
}
