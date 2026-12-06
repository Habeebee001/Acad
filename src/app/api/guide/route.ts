import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB } from "@/lib/db";
import { guideCandidates, guideSchema, geminiConfigured, understandWithGemini, rankWithGemini, guidedContext, guideReply } from "@/lib/guide";
export function GET(){return Response.json({aiAvailable:geminiConfigured(),provider:"gemini"});}
export const POST=api(async req=>{
 const user=await getSessionUser();if(!user)return Response.json({error:"Sign in to use Acad Guide"},{status:401});
 const submitted=guideSchema.parse(await req.json()), db=loadDB();
 let input=guidedContext(submitted),mode="guided",notice="Guided conversation uses keyword matching and simple $budget / within N days rules. It is not an AI review. Form fields override chat constraints.", aiAllowed=false;
 if(submitted.useAI){
  if(geminiConfigured()){
   const day=new Date().toISOString().slice(0,10),owner=db.users.find(u=>u.id===user.id)!;
   const total=db.users.reduce((n,u)=>n+(u.guideUsage?.day===day?u.guideUsage.calls:0),0),used=owner.guideUsage?.day===day?owner.guideUsage.calls:0;
   if(used+2<=10&&total+2<=100){
    // Reserve both potential provider calls before starting; failures also consume quota.
    owner.guideUsage={day,calls:used+2};saveDB();
    try{input=await understandWithGemini(submitted);aiAllowed=true;mode="ai";notice="Gemini-assisted conversation. Check the interpreted requirements below. Seller content remains unverified.";}catch{notice="Gemini is unavailable. Using guided context instead. Check the interpreted requirements before choosing a service.";}
   }else notice="Daily AI limit reached. Continuing with guided conversation.";
  }else notice="Gemini is not configured. Continuing with guided conversation; no external AI request was made.";
 }
 const candidates=guideCandidates(db,input);let matches=candidates.slice(0,3);
 if(aiAllowed&&candidates.length){try{const ids=await rankWithGemini(input,candidates);matches=ids.map(id=>candidates.find(c=>c.id===id)!);}catch{notice+=" AI ranking was unavailable; the shortlist uses guided keyword ranking.";}}
 return Response.json({mode,notice,reply:guideReply(input,matches.length),understood:{brief:input.brief,budget:input.budget??null,deliveryDays:input.deliveryDays??null,language:input.language,category:input.category},matches:matches.map(({score,description,expertise,portfolio,...publicMatch})=>publicMatch),questions:["Confirm the exact deliverables with the seller before ordering.","Share only files you own or have permission to share."],noMatch:!matches.length});
});
