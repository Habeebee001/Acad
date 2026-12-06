import test from 'node:test';
import assert from 'node:assert/strict';
import { databaseFailureCode } from '../src/lib/database-status.ts';
test('database diagnostics expose categories, not raw URLs, tokens, SQL or messages',()=>{
 for(const [message,code] of [['401 Unauthorized token private-value','DATABASE_AUTHENTICATION'],['ENOENT missing migration /private/path','DATABASE_MIGRATION_FILES'],['no such table users','DATABASE_SCHEMA'],['fetch failed secret-url','DATABASE_CONNECTION'],['unexpected private-value','DATABASE_UNAVAILABLE']])assert.equal(databaseFailureCode(Error(message)),code);
 assert.equal(databaseFailureCode({cause:{code:'ECONNRESET'}}),'DATABASE_CONNECTION');
});
