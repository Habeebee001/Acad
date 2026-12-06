import {api,HttpError} from '@/lib/api';
import {getSessionUser} from '@/lib/auth';
import {loadDB,saveDB,uid,nowISO} from '@/lib/db';
import {confirmAdminPassword} from '@/lib/admin-security';
import {z} from 'zod';
export const POST=api(async req=>{
 const user=await getSessionUser(),db=loadDB(),email=process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
 if(!email||!user||user.role!=='ADMIN'||user.email.toLowerCase()!==email)throw new HttpError(403,'Only the operator-authorized administrator may activate Super Admin access');
 if(db.users.some(u=>u.isSuperAdmin)||db.auditLogs.some(a=>a.action==='super_admin_activated'))throw new HttpError(409,'Super Admin activation has already been completed');
 const {password}=z.object({password:z.string().min(1).max(128)}).strict().parse(await req.json());
 if(!await confirmAdminPassword(user,password))return Response.json({error:'Password is incorrect'},{status:403});
 user.isSuperAdmin=true;user.tokenVersion=(user.tokenVersion||0)+1;user.updatedAt=nowISO();
 db.auditLogs.push({id:uid(),action:'super_admin_activated',actorId:user.id,targetId:user.id,createdAt:nowISO()});saveDB();
 return Response.json({message:'Super Admin activated. Sign out and sign in again.'});
});
