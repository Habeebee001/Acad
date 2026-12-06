import test from 'node:test';
import assert from 'node:assert/strict';
import {storageConfiguration,checkStorage} from '../src/lib/storage-check.ts';
test('storage readiness never exposes credentials and rejects unsafe endpoint shapes',()=>{
 const env={S3_BUCKET:'bucket',S3_ACCESS_KEY_ID:'secret-id',S3_SECRET_ACCESS_KEY:'secret-key',S3_ENDPOINT:'https://account.r2.cloudflarestorage.com'};
 assert.equal(storageConfiguration(env).configured,true);
 assert.ok(!JSON.stringify(storageConfiguration(env)).includes('secret'));
 for(const endpoint of ['http://host','https://host/bucket','https://user:password@host','https://host?key=secret','invalid'])assert.equal(storageConfiguration({...env,S3_ENDPOINT:endpoint}).configured,false);
 assert.deepEqual(storageConfiguration({}).missing,['S3_BUCKET','S3_ACCESS_KEY_ID','S3_SECRET_ACCESS_KEY']);
});
test('read-only bucket probe bounds network waiting and returns only safe categories',async()=>{
 const ok=await checkStorage({send:async(command,options)=>{assert.equal(command.constructor.name,'HeadBucketCommand');assert.equal(command.input.Bucket,'bucket');assert.ok(options.abortSignal);}},'bucket');
 assert.equal(ok.connected,true);
 for(const [status,code] of [[403,'STORAGE_ACCESS_DENIED'],[404,'STORAGE_BUCKET_NOT_FOUND'],[500,'STORAGE_UNAVAILABLE']]){
  const result=await checkStorage({send:async()=>{throw {$metadata:{httpStatusCode:status},message:'secret endpoint and key'};}},'bucket');
  assert.equal(result.code,code);assert.ok(!JSON.stringify(result).includes('secret'));
 }
});
