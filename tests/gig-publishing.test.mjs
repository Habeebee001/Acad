import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { requireApprovedImages, existingPublication, publicationFingerprint } from '../src/lib/gig-publishing.ts';
import {normalizeCover,verifyCover} from '../src/lib/gig-image.ts';
import {formatRating} from '../src/lib/utils.ts';
test('rating display uses exactly one decimal',()=>{assert.equal(formatRating(4.5),'4.5');assert.equal(formatRating(5),'5.0');});
test('only owned and approved cover records can be published',()=>{
 const id=randomUUID(),image=`/api/gig-images/${id}`,db={uploads:[{id,ownerId:'seller',kind:'GIG_IMAGE',status:'CLEAN',brandingApproved:true}]};
 requireApprovedImages(db,[image],'seller');
 assert.throws(()=>requireApprovedImages(db,[image],'other'));
 assert.throws(()=>requireApprovedImages(db,['https://example.com/brand.png'],'seller'));
 db.uploads[0].brandingApproved=false;assert.throws(()=>requireApprovedImages(db,[image],'seller'));
});
test('publication identity rejects key reuse with changed data and deleted publications',()=>{
 const fingerprint=publicationFingerprint({title:'Service'}),gig={id:'one',sellerId:'seller',publishKey:'key',publishFingerprint:fingerprint,status:'ACTIVE',createdAt:new Date().toISOString()},db={gigs:[gig]};
 assert.equal(existingPublication(db,'seller','key',fingerprint).id,'one');
 assert.equal(existingPublication(db,'seller','other-key',fingerprint).id,'one');
 assert.throws(()=>existingPublication(db,'seller','key','changed'));
 gig.status='DELETED';assert.throws(()=>existingPublication(db,'seller','key',fingerprint));
});
test('cover processing only accepts bounded raster input and strips metadata by re-encoding',async()=>{
 const input=await sharp({create:{width:100,height:80,channels:3,background:'white'}}).png().toBuffer();
 const bytes=await normalizeCover(input.toString('base64'));assert.equal((await sharp(bytes).metadata()).format,'jpeg');
 await assert.rejects(normalizeCover(Buffer.from('<svg></svg>').toString('base64')));
 await assert.rejects(normalizeCover('a'.repeat(2800001)));
});
test('vision decisions are schema validated and fail closed on provider or output failures',async()=>{
 const old=process.env.GEMINI_API_KEY;process.env.GEMINI_API_KEY='test-only';
 try{
  const response=value=>async(_url,init)=>{const payload=JSON.parse(init.body);assert.ok(payload.contents[0].parts[0].inlineData);return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(value)}]}}]});};
  assert.equal(await verifyCover(Buffer.from('raster'),response({approved:true})),true);
  assert.equal(await verifyCover(Buffer.from('raster'),response({approved:false})),false);
  await assert.rejects(verifyCover(Buffer.from('raster'),response({approved:'true'})));
  await assert.rejects(verifyCover(Buffer.from('raster'),async()=>new Response('raw secret',{status:429})),e=>!e.message.includes('secret'));
 }finally{if(old===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=old;}
});
