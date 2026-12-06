import {HttpError} from './api';
import {loadDB,saveDB,type User} from './db';
import {verifyPassword} from './auth';
export function requireSuperAdmin(user:User|null){if(!user||user.role!=='ADMIN'||!user.isSuperAdmin)throw new HttpError(403,'Super Admin access required');}
export async function confirmAdminPassword(user:User,password:string){
 const db=loadDB(),id=`admin-control:${user.id}`,time=Date.now();let entry=db.authTokens.find(x=>x.id===id);
 if(entry&&entry.resetAt>time&&entry.attempts>=5)throw new HttpError(429,'Too many password attempts. Wait 15 minutes.');
 if(await verifyPassword(password,user.passwordHash))return true;
 if(!entry){entry={id,attempts:0,resetAt:time+900000};db.authTokens.push(entry);}
 if(entry.resetAt<=time){entry.attempts=0;entry.resetAt=time+900000;}entry.attempts++;saveDB();return false;
}
