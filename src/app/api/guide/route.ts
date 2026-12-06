import {currentFeePolicy} from "@/lib/fee-policy";
import { api, AfterDatabase } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB } from "@/lib/db";
import { guideCandidates, guideSchema, geminiConfigured, understandWithGemini, rankWithGemini, guidedContext, guideReply, geminiFailureCode, failureMessages, type GeminiFailureCode } from "@/lib/guide";
import { guideCooldown, pauseGuide } from "@/lib/guide-cooldown";
export function GET(){return Response.json({aiAvailable:geminiConfigured(),provider:"gemini"});}
export const POST=api(async req=>{
 const user=await getSessionUser();if(!user)return Response.json({error:"Sign in to use Acad Guide"},{status:401});
 const submitted=guideSchema.parse(await req.json()),db=loadDB();
 const feePolicy=currentFeePolicy(db);
 const snapshot={users:db.users,gigs:db.gigs,orders:db.orders,reviews:db.reviews} as typeof db;
 const cooldown=submitted.useAI?guideCooldown():null;
 let permitted=false,limitReached=false;
 if(submitted.useAI&&geminiConfigured()&&!cooldown){
  const day=new Date().toISOString().slice(0,10),owner=db.users.find(u=>u.id===user.id)!;
  const total=db.users.reduce((n,u)=>n+(u.guideUsage?.day===day?u.guideUsage.calls:0),0),used=owner.guideUsage?.day===day?owner.guideUsage.calls:0;
  if(used+2<=10&&total+2<=100){owner.guideUsage={day,calls:used+2};saveDB();permitted=true;}else limitReached=true;
 }
 // Commit quota reservation before network I/O: no database write lock during Gemini calls.
 return new AfterDatabase(async()=>{
  const started=Date.now();const signal=AbortSignal.timeout(7000);
  let input=guidedContext(submitted),mode="guided",notice="Guided conversation uses keyword matching and simple $budget / within N days rules. Form fields override chat constraints.",understoodByAI=false,failure:GeminiFailureCode|undefined;
  if(cooldown){failure=cooldown.code;notice=`${failureMessages[failure]} Using guided matching during a short cooldown (${cooldown.retryAfterSeconds}s remaining).`;}
  else if(permitted){try{input=await understandWithGemini(submitted,fetch,signal);understoodByAI=true;mode="ai";notice="Gemini-assisted conversation. Check the interpreted requirements below. Seller content remains unverified.";}catch(e){failure=geminiFailureCode(e);pauseGuide(failure);notice=`${failureMessages[failure]} Using guided context instead. Check the interpreted requirements before choosing a service.`;}}
  else if(limitReached)notice="Daily AI limit reached. Continuing with guided conversation.";
  else if(submitted.useAI)notice="Gemini is not configured. Continuing with guided conversation; no external AI request was made.";
  const candidates=guideCandidates(snapshot,input,feePolicy);let matches=candidates.slice(0,3),ranking="guided";
  if(understoodByAI&&candidates.length>1&&!signal.aborted){try{const ids=await rankWithGemini(input,candidates,fetch,signal);matches=ids.map(id=>candidates.find(c=>c.id===id)!);ranking="ai";}catch(e){failure=geminiFailureCode(e);pauseGuide(failure);notice+=` ${failureMessages[failure]} The shortlist uses guided ranking.`;}}
  else if(understoodByAI&&candidates.length===1)ranking="single_candidate";
  else if(understoodByAI&&candidates.length>1&&signal.aborted)notice+=" The AI time budget was reached; the shortlist uses guided ranking.";
  if(failure)console.warn(JSON.stringify({event:"guide_provider_fallback",code:failure,elapsedMs:Date.now()-started}));
  return Response.json({mode,ranking,notice,providerIssue:failure||null,processingMs:Date.now()-started,reply:guideReply(input,matches.length),understood:{brief:input.brief,budget:input.budget??null,deliveryDays:input.deliveryDays??null,language:input.language,category:input.category},matches:matches.map(({score,description,expertise,portfolio,...publicMatch})=>publicMatch),questions:["Confirm the exact deliverables with the seller before ordering.","Share only files you own or have permission to share."],noMatch:!matches.length});
 });
});
