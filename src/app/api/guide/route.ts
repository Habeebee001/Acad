import { api } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { loadDB, saveDB } from "@/lib/db";
import { guideCandidates, guideSchema, openAIConfigured, rankWithOpenAI } from "@/lib/guide";
export function GET(){return Response.json({aiAvailable:openAIConfigured()});}
export const POST=api(async req=>{
 const user=await getSessionUser();if(!user)return Response.json({error:"Sign in to use Acad Guide"},{status:401});
 const input=guideSchema.parse(await req.json()), db=loadDB();
 const candidates=guideCandidates(db,input);
 let matches=candidates.slice(0,3), mode="guided", notice="Guided matching uses keyword relevance and your constraints. It is not an AI review or a guarantee of suitability.";
 if(input.useAI&&candidates.length){
  if(openAIConfigured()){
   const day=new Date().toISOString().slice(0,10), owner=db.users.find(u=>u.id===user.id)!;
   const total=db.users.reduce((n,u)=>n+(u.guideUsage?.day===day?u.guideUsage.calls:0),0);
   const used=owner.guideUsage?.day===day?owner.guideUsage.calls:0;
   if(used<10&&total<100){
    owner.guideUsage={day,calls:used+1};saveDB();
    try{const ids=await rankWithOpenAI(input,candidates);matches=ids.map(id=>candidates.find(c=>c.id===id)!);mode="ai";notice="AI-assisted ranking of eligible public listings. Check the service scope and seller claims before deciding.";}catch{notice="AI is unavailable. Showing guided matches instead; no message was sent and no order was created.";}
   }else notice="The daily AI request limit has been reached. Showing guided matches instead.";
  }else notice="AI is not configured. Showing guided matches; no external AI request was made.";
 }
 return Response.json({mode,notice,matches:matches.map(({score,description,expertise,portfolio,...publicMatch})=>publicMatch),questions:["What specific learning outcome or deliverable should this support?","What files or background can you share safely?","Does the package include your exact scope? Ask the seller before ordering."],noMatch:!matches.length});
});
