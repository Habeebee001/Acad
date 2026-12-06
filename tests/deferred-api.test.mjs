import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
test('deferred API work runs after commit, outside the database context and write lock',async()=>{
 const file=`${process.cwd()}/data/deferred-${randomUUID()}.db`;
 process.env.TURSO_DATABASE_URL=`file:${file}`;process.env.TURSO_AUTH_TOKEN='';
 const {api,AfterDatabase}=await import('../src/lib/api.ts');
 const {loadDB,saveDB,withDatabase,database}=await import('../src/lib/db.ts');
 try {
  const handler=api(async()=>{
   loadDB().auditLogs.push({id:'before',action:'reserved'});saveDB();
   return new AfterDatabase(async()=>{
    assert.throws(()=>loadDB(),/withDatabase/);
    // A new transaction must see the committed reservation, not a transaction in progress.
    await withDatabase(async()=>{assert.ok(loadDB().auditLogs.some(x=>x.id==='before'));loadDB().auditLogs.push({id:'after'});saveDB();});
    return Response.json({ok:true});
   });
  });
  const response=await handler(new Request('http://localhost/api/test',{method:'POST',body:'{}'}));
  assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true});assert.ok(response.headers.get('X-Request-Id'));
  await withDatabase(async()=>assert.ok(loadDB().auditLogs.some(x=>x.id==='after')));
  await withDatabase(async()=>{
   assert.equal(loadDB().auditLogs.length,0,'unrequested tables are not loaded');
   assert.throws(()=>saveDB(),/Read-only/);
  },{readOnly:true,tables:['users']});
  await withDatabase(async()=>assert.ok(loadDB().auditLogs.some(x=>x.id==='after')));
 } finally {database().close();for(const suffix of ['', '-wal','-shm'])await unlink(file+suffix).catch(()=>{});}
});
