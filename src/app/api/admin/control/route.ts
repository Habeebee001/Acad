import {api,HttpError} from '@/lib/api';
import {getSessionUser} from '@/lib/auth';
import {loadDB,saveDB,uid,nowISO} from '@/lib/db';
import {requireSuperAdmin,confirmAdminPassword} from '@/lib/admin-security';
import {currentFeePolicy,feePolicySchema} from '@/lib/fee-policy';
import {z} from 'zod';
export const GET=api(async()=>{
 const user=await getSessionUser();requireSuperAdmin(user);const db=loadDB();
 const counts=(rows:{status:string}[])=>rows.reduce((out:Record<string,number>,row)=>(out[row.status]=(out[row.status]||0)+1,out),{});
 return Response.json({profile:{name:user!.name,email:user!.email,access:'Super Admin'},policy:currentFeePolicy(db),orders:counts(db.orders),gigs:counts(db.gigs),operations:{users:db.users.length,sellers:db.users.filter(u=>u.role==='SELLER').length,administrators:db.users.filter(u=>u.role==='ADMIN').length,openDisputes:db.disputes.filter(d=>d.status==='OPEN').length,openReports:db.reports.filter(r=>r.status==='OPEN').length,pendingScans:db.uploads.filter(f=>f.status==='PENDING_SCAN').length,pendingMail:db.outbox.filter(m=>m.status!=='SENT').length,withdrawalsAwaitingAction:db.withdrawals.filter(w=>['REQUESTED','PROCESSING'].includes(w.status)).length},ledger:{walletBalances:db.users.reduce((n,u)=>n+u.balance,0),pendingSellerClearance:db.users.reduce((n,u)=>n+u.pendingClearance,0),heldOrderTotals:db.orders.filter(o=>o.escrowStatus==='HELD').reduce((n,o)=>n+o.total,0)},feeHistory:db.auditLogs.filter(a=>a.action==='fee_policy_changed').sort((a,b)=>(Number(b.revision)||0)-(Number(a.revision)||0)).slice(0,20),providers:{email:'Pending activation and live verification',payments:'Pending activation and live verification',storage:'Use the storage connection check; uploads and scanning require end-to-end verification'}});
},{readOnly:true});
const schema=z.discriminatedUnion('action',[
 z.object({action:z.literal('fees'),policy:feePolicySchema,version:z.string().min(1).max(100),reason:z.string().trim().min(10).max(500),password:z.string().min(1).max(128)}).strict(),
 z.object({action:z.literal('access'),email:z.string().email().max(254),role:z.enum(['ADMIN','SELLER','BUYER']),reason:z.string().trim().min(10).max(500),password:z.string().min(1).max(128)}).strict()
]);
export const PATCH=api(async req=>{
 const user=await getSessionUser();requireSuperAdmin(user);const input=schema.parse(await req.json()),db=loadDB();
 if(!await confirmAdminPassword(user!,input.password))return Response.json({error:'Password is incorrect'},{status:403});
 if(input.action==='fees'){
  const before=currentFeePolicy(db);if(before.version!==input.version)throw new HttpError(409,'Fees changed in another session. Reload and review before saving.');
  db.auditLogs.push({id:uid(),action:'fee_policy_changed',actorId:user!.id,before,revision:1+db.auditLogs.filter(a=>a.action==='fee_policy_changed').reduce((n,a)=>Math.max(n,Number(a.revision)||0),0),policy:input.policy,reason:input.reason,createdAt:nowISO()});saveDB();
  return Response.json({message:'Fees updated for new orders only. Existing orders are unchanged.',policy:currentFeePolicy(db)});
 }
 const target=db.users.find(u=>u.email.toLowerCase()===input.email.toLowerCase());
 if(!target)throw new HttpError(404,'Account not found');
 if(target.isSuperAdmin||target.id===user!.id)throw new HttpError(409,'The Super Admin account cannot be changed through delegated access controls');
 if(target.suspended)throw new HttpError(409,'Reinstate the account before changing access');
 const before=target.role;target.role=input.role;target.tokenVersion=(target.tokenVersion||0)+1;target.updatedAt=nowISO();
 db.auditLogs.push({id:uid(),action:'admin_access_changed',actorId:user!.id,targetId:target.id,before,role:input.role,reason:input.reason,createdAt:nowISO()});saveDB();
 return Response.json({message:'Account access updated. The account must sign in again.'});
});
