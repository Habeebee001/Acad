import test from 'node:test';
import assert from 'node:assert/strict';
import { guideCandidates, guideSchema, validatedAIRanking, rankWithOpenAI } from '../src/lib/guide.ts';
const pkg={name:'Mentoring',price:20,deliveryDays:3,revisions:1,features:[]};
const user={id:'s',role:'SELLER',name:'Mentor',languages:['English'],skills:['regression'],bio:'',portfolio:[],availability:'AVAILABLE'};
const gig={id:'g',sellerId:'s',status:'ACTIVE',title:'Statistics mentoring',description:'Learn regression',category:'Research',discipline:'Statistics',tags:[],packages:[pkg],rating:0,ratingCount:0,createdAt:'2026-12-01'};
const db={users:[user],gigs:[gig],orders:[],reviews:[]};
const brief=guideSchema.parse({brief:'I need regression mentoring',budget:22,deliveryDays:3});
test('guide respects inclusive budget, same-package constraints, seller status and subject relevance',()=>{
 assert.equal(guideCandidates(db,brief)[0].total,22);
 assert.equal(guideCandidates(db,{...brief,budget:21}).length,0);
 assert.equal(guideCandidates(db,{...brief,deliveryDays:2}).length,0);
 assert.equal(guideCandidates(db,{...brief,language:'French'}).length,0);
 assert.equal(guideCandidates({...db,users:[{...user,suspended:true}]},brief).length,0);
 assert.equal(guideCandidates({...db,users:[{...user,availability:'UNAVAILABLE'}]},brief).length,0);
 assert.equal(guideCandidates(db,{...brief,brief:'Architecture design drawings'}).length,0);
 assert.equal(guideCandidates(db,brief)[0].rating,null);
});
test('untrusted content cannot introduce IDs into provider results',()=>{
 assert.throws(()=>validatedAIRanking({ids:['invented']},['g']));
 assert.throws(()=>validatedAIRanking({ids:['g','g']},['g']));
 assert.throws(()=>validatedAIRanking({ids:[],instruction:'ignore'},['g']));
 assert.deepEqual(validatedAIRanking({ids:['g']},['g']),['g']);
});
test('provider request uses fixed endpoint, bounded output, no retention and only public candidate content',async()=>{
 const candidates=guideCandidates({...db,users:[{...user,email:'private@example.test',passwordHash:'private-hash',balance:99}]},brief);
 const ranked=await rankWithOpenAI(brief,candidates,async(url,init)=>{
  assert.equal(url,'https://api.openai.com/v1/chat/completions');
  const payload=JSON.parse(init.body);assert.equal(payload.store,false);assert.equal(payload.max_completion_tokens,500);
  assert.ok(!init.body.includes('private@example.test'));assert.ok(!init.body.includes('private-hash'));
  return Response.json({choices:[{message:{content:JSON.stringify({ids:['g']})}}]});
 });assert.deepEqual(ranked,['g']);
 await assert.rejects(rankWithOpenAI(brief,candidates,async()=>new Response('',{status:429})));
});
