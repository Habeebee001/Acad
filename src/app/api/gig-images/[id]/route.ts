import { api, AfterDatabase } from '@/lib/api';
import { loadDB } from '@/lib/db';
import { storage } from '@/lib/storage';
import { GetObjectCommand } from '@aws-sdk/client-s3';
export const GET = api(async (_req,ctx)=>{
  const {id}=await ctx.params, db=loadDB();
  const file=db.uploads.find(f=>f.id===id&&f.kind==='GIG_IMAGE'&&f.status==='CLEAN'&&f.brandingApproved&&f.etag);
  if(!file||!db.gigs.some(g=>g.status==='ACTIVE'&&g.images.includes(`/api/gig-images/${id}`)))return new Response(null,{status:404});
  return new AfterDatabase(async()=>{
    const object=await storage().send(new GetObjectCommand({Bucket:process.env.S3_BUCKET,Key:file.key,IfMatch:file.etag}),{abortSignal:AbortSignal.timeout(6000)});
    if(!object.Body||object.ContentLength!>2000000)return new Response(null,{status:502});
    return new Response(new Uint8Array(await object.Body.transformToByteArray()).buffer,{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff'}});
  });
}, {readOnly:true,tables:["gigs","uploads"]});
