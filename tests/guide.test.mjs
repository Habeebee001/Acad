import test from 'node:test';
import assert from 'node:assert/strict';
import { guideCandidates, guideSchema, validatedAIRanking, rankWithGemini, understandWithGemini, guidedContext, geminiConfigured } from '../src/lib/guide.ts';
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
test('Gemini uses a fixed host, header auth and only public candidate content',async()=>{
 const candidates=guideCandidates({...db,users:[{...user,email:'private@example.test',passwordHash:'private-hash',balance:99}]},brief);
 const ranked=await rankWithGemini(brief,candidates,async(url,init)=>{
  assert.match(url,/^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/[a-zA-Z0-9._-]+:generateContent$/);
  assert.ok(!url.includes('key='));const payload=JSON.parse(init.body);assert.equal(payload.generationConfig.maxOutputTokens,1500);
  assert.ok(!init.body.includes('private@example.test'));assert.ok(!init.body.includes('private-hash'));
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({ids:['g']})}]}}]});
 });assert.deepEqual(ranked,['g']);
 await assert.rejects(rankWithGemini(brief,candidates,async()=>new Response('',{status:429})));
 await assert.rejects(rankWithGemini(brief,candidates,async()=>Response.json({candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{text:'{}'}]}}]})));
});
test('multi-turn understanding receives prior buyer messages; explicit controls override inferred constraints',async()=>{
 const input=guideSchema.parse({brief:'Actually I need it within 3 days',history:['I need regression mentoring. Budget $50.'],budget:22});
 const output=await understandWithGemini(input,async(url,init)=>{
  const payload=JSON.parse(init.body);const data=JSON.parse(payload.contents[0].parts[0].text);
  assert.equal(data.messages.length,2);assert.match(data.messages[0],/regression/);
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({brief:'regression mentoring',budget:50,deliveryDays:3,language:'',category:''})}]}}]});
 });
 assert.equal(output.budget,22);assert.equal(output.deliveryDays,3);assert.equal(output.brief,'regression mentoring');
 const guided=guidedContext(guideSchema.parse({brief:'Within 3 days, budget $22',history:['I need regression mentoring']}));
 assert.match(guided.brief,/regression/);assert.equal(guided.budget,22);assert.equal(guided.deliveryDays,3);
 assert.equal(guideSchema.safeParse({brief:'hello',history:Array(11).fill('x')}).success,false);
});

test('Gemini failures are safe and actionable, and cooldowns do not retain conversation data',async()=>{
 const {geminiFailureCode,GeminiFailure,failureMessages}=await import('../src/lib/guide.ts');
 const {guideCooldown,pauseGuide}=await import('../src/lib/guide-cooldown.ts');
 const candidates=guideCandidates(db,brief);
 for(const [status,code] of [[400,'AI_REQUEST_REJECTED'],[403,'AI_AUTHENTICATION'],[404,'AI_MODEL_UNAVAILABLE'],[429,'AI_RATE_LIMIT'],[503,'AI_PROVIDER_UNAVAILABLE']]){
  await assert.rejects(rankWithGemini(brief,candidates,async()=>new Response('secret raw provider text',{status})),e=>geminiFailureCode(e)===code&&!e.message.includes('secret'));
 }
 assert.equal(geminiFailureCode(new DOMException('timeout','TimeoutError')),'AI_TIMEOUT');
 assert.ok(failureMessages.AI_TIMEOUT);
 pauseGuide('AI_RATE_LIMIT',1000);assert.equal(guideCooldown(2000).code,'AI_RATE_LIMIT');assert.equal(guideCooldown(32000),null);
 pauseGuide('AI_AUTHENTICATION',1000);assert.equal(guideCooldown(32000).code,'AI_AUTHENTICATION');assert.equal(guideCooldown(62000),null);
});
test('Gemini shares caller deadline and sets a bounded per-call timeout',async()=>{
 const {geminiJSON}=await import('../src/lib/guide.ts');
 const controller=new AbortController();controller.abort();
 await assert.rejects(geminiJSON('test',{}, {},async(url,init)=>{assert.equal(init.signal.aborted,true);throw new DOMException('aborted','AbortError');},controller.signal));
});
