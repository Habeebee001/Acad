// Environment dashboards sometimes receive copied quotes/newlines. Normalize only
// surrounding whitespace and one matching quote pair; never alter token contents.
export function cleanDatabaseSetting(value:string|undefined){
 let text=(value||"").trim();
 if(text.length>=2&&((text.startsWith('"')&&text.endsWith('"'))||(text.startsWith("'")&&text.endsWith("'"))))text=text.slice(1,-1).trim();
 return text;
}
export function databaseConfigChecks(){
 const url=cleanDatabaseSetting(process.env.TURSO_DATABASE_URL),token=cleanDatabaseSetting(process.env.TURSO_AUTH_TOKEN);
 let endpointFormatValid=false;
 try{const parsed=new URL(url);endpointFormatValid=["libsql:","https:","http:","file:"].includes(parsed.protocol)&&(parsed.protocol==="file:"||!!parsed.hostname)&&!parsed.username&&!parsed.password&&!parsed.search&&!parsed.hash&&(parsed.protocol==="file:"||["","/"].includes(parsed.pathname));}catch{}
 return {endpointConfigured:!!url,endpointFormatValid,tokenConfigured:!!token,tokenLooksLikeJWT:/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)};
}
