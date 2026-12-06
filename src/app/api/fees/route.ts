import {api} from '@/lib/api';
import {loadDB} from '@/lib/db';
import {currentFeePolicy} from '@/lib/fee-policy';
export const GET=api(async()=>Response.json({policy:currentFeePolicy(loadDB())}),{readOnly:true,tables:['auditLogs']});
