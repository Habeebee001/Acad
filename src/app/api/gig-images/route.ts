import { api, AfterDatabase, HttpError } from '@/lib/api';
import { getSessionUser } from '@/lib/auth';
import { loadDB, saveDB, withDatabase, uid, nowISO } from '@/lib/db';
import { storage } from '@/lib/storage';
import { normalizeCover, verifyCover } from '@/lib/gig-image';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { z } from 'zod';
export const POST = api(async req => {
  const user = await getSessionUser();
  if (!user || !['SELLER','ADMIN'].includes(user.role)) throw new HttpError(403, 'Seller account required');
  const {data} = z.object({data:z.string().min(1).max(2800000)}).strict().parse(await req.json());
  const db = loadDB(), day = nowISO().slice(0,10);
  const owner = db.users.find(x=>x.id===user.id)!;
  const used = owner.coverUsage?.day===day ? owner.coverUsage.calls : 0;
  const globalUsed=db.users.reduce((total,u)=>total+(u.coverUsage?.day===day?u.coverUsage.calls:0),0);
  if(globalUsed>=100)throw new HttpError(429,"Daily platform cover verification limit reached. Try again tomorrow.");
  if (used>=10) throw new HttpError(429,'Daily cover verification limit reached (10 attempts).');
  owner.coverUsage={day,calls:used+1};saveDB();
  return new AfterDatabase(async()=>{
    let bytes: Buffer;
    try { bytes=await normalizeCover(data); } catch { throw new HttpError(400,'Use a valid still PNG or JPEG up to 2 MB and 16 megapixels.'); }
    let approved=false;
    try {approved=await verifyCover(bytes);} catch {throw new HttpError(503,'Cover verification is unavailable. Try again later or publish without a cover.');}
    if(!approved)throw new HttpError(422,'Image rejected: remove names, personal branding, logos, watermarks, contact details and external promotions. Use a clear, unbranded service image.');
    const imageId=uid(), key=`gig-covers/${user.id}/${imageId}.jpg`;
    const object=await storage().send(new PutObjectCommand({Bucket:process.env.S3_BUCKET,Key:key,Body:bytes,ContentType:'image/jpeg',IfNoneMatch:'*'}),{abortSignal:AbortSignal.timeout(10000)});
    if(!object.ETag)throw new HttpError(503,'Storage did not confirm the image version. Please retry.');
    await withDatabase(async()=>{
      const current=loadDB().users.find(x=>x.id===user.id);
      if(!current||current.suspended||!['SELLER','ADMIN'].includes(current.role))throw new HttpError(403,'Seller account required');
      loadDB().uploads.push({id:imageId,key,ownerId:user.id,kind:'GIG_IMAGE',status:'CLEAN',brandingApproved:true,etag:object.ETag,mime:'image/jpeg',size:bytes.length,createdAt:nowISO()});saveDB();
    });
    return Response.json({image:`/api/gig-images/${imageId}`,message:'Automated branding check passed. Images are public when linked to an active gig.'});
  });
});
