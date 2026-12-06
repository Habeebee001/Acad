import { z } from 'zod';
import type { Store } from './db';
export const feePolicySchema=z.object({buyerRate:z.number().finite().min(0).max(0.30),buyerMinimum:z.number().finite().min(0).max(100).refine(n=>Math.abs(n*100-Math.round(n*100))<1e-6,'Use at most two decimal places'),sellerRate:z.number().finite().min(0).max(0.50)}).strict();
export type FeePolicy=z.infer<typeof feePolicySchema> & {version:string};
export const DEFAULT_FEE_POLICY:FeePolicy={buyerRate:0.05,buyerMinimum:2,sellerRate:0.20,version:'initial'};
export function currentFeePolicy(db: Pick<Store,'auditLogs'>):FeePolicy{
 const latest=db.auditLogs.filter(a=>a.action==='fee_policy_changed').sort((a,b)=>(Number(b.revision)||0)-(Number(a.revision)||0)||String(b.createdAt||'').localeCompare(String(a.createdAt||''))||b.id.localeCompare(a.id))[0];
 if(!latest)return {...DEFAULT_FEE_POLICY};
 return {...feePolicySchema.parse(latest.policy),version:latest.id};
}
export function sellerCommission(order:{price:number;extrasTotal:number;sellerCommission?:number;sellerCommissionRate?:number}){
 return order.sellerCommission ?? Math.round((order.price+order.extrasTotal)*(order.sellerCommissionRate??0.20)*100)/100;
}
