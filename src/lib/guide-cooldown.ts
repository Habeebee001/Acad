import { createHash } from "node:crypto";
import type { GeminiFailureCode } from "./guide";
// Best-effort, per warm server instance. Never caches briefs or recommendations.
let cooldown: {key:string;until:number;code:GeminiFailureCode}|undefined;
function configKey(){return createHash("sha256").update(`${process.env.GEMINI_MODEL||"gemini-flash-latest"}:${process.env.GEMINI_API_KEY||""}`).digest("hex");}
export function guideCooldown(now=Date.now()){
 if(cooldown&&cooldown.key===configKey()&&cooldown.until>now)return {code:cooldown.code,retryAfterSeconds:Math.ceil((cooldown.until-now)/1000)};
 return null;
}
export function pauseGuide(code:GeminiFailureCode,now=Date.now()){
 cooldown={key:configKey(),code,until:now+(["AI_AUTHENTICATION","AI_MODEL_UNAVAILABLE","AI_REQUEST_REJECTED"].includes(code)?60000:30000)};
}
