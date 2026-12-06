import { api, HttpError } from '@/lib/api';
import { getSessionUser, verifyPassword } from '@/lib/auth';
import { loadDB, saveDB, uid, nowISO } from '@/lib/db';
import { checkAdminBootstrap } from '@/lib/admin-bootstrap';
import { z } from 'zod';
export const POST = api(async req=>{
  const user=await getSessionUser(), db=loadDB();
  checkAdminBootstrap(db,user);
  const {password}=z.object({password:z.string().min(1).max(128)}).strict().parse(await req.json());
  const id=`admin-setup:${user!.id}`, entry=db.authTokens.find(x=>x.id===id), time=Date.now();
  if(entry&&entry.resetAt>time&&entry.attempts>=5)throw new HttpError(429,'Too many setup attempts. Wait 15 minutes.');
  const verified=await verifyPassword(password,user!.passwordHash);
  if(!verified){
    if(entry){if(entry.resetAt<=time){entry.attempts=0;entry.resetAt=time+900000;}entry.attempts++;}
    else db.authTokens.push({id,attempts:1,resetAt:time+900000});
    saveDB();return Response.json({error:'Password is incorrect'},{status:403});
  }
  user!.role='ADMIN';user!.isSuperAdmin=true;
  db.auditLogs.push({id:uid(),action:'super_admin_activated',actorId:user!.id,targetId:user!.id,createdAt:nowISO()});user!.tokenVersion=(user!.tokenVersion||0)+1;user!.updatedAt=nowISO();
  db.auditLogs.push({id:uid(),action:'admin_bootstrap_consumed',actorId:user!.id,targetId:user!.id,createdAt:nowISO()});saveDB();
  return Response.json({message:'Administrator activated. Sign out and sign in again to continue.'});
});
