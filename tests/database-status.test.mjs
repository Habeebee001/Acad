import test from 'node:test';
import assert from 'node:assert/strict';
import { databaseFailureCode, databaseErrorDetails } from '../src/lib/database-status.ts';
test('database diagnostics expose categories, not raw URLs, tokens, SQL or messages',()=>{
 for(const [message,code] of [['401 Unauthorized token private-value','DATABASE_AUTHENTICATION'],['ENOENT missing migration /private/path','DATABASE_MIGRATION_FILES'],['no such table users','DATABASE_SCHEMA'],['fetch failed secret-url','DATABASE_CONNECTION'],['unexpected private-value','DATABASE_UNAVAILABLE']])assert.equal(databaseFailureCode(Error(message)),code);
 assert.equal(databaseFailureCode({cause:{code:'ECONNRESET'}}),'DATABASE_CONNECTION');
});

test('driver details are allowlisted and credential-bearing messages are never returned',()=>{
 assert.deepEqual(databaseErrorDetails({code:'SERVER_ERROR',message:'Server returned HTTP status 400 secret-token'}),{driverCode:'SERVER_ERROR',httpStatus:400});
 assert.equal(databaseFailureCode({code:'URL_INVALID',message:'private-url'}),'DATABASE_CONFIGURATION');
 assert.equal(databaseFailureCode(Error('SQLITE_READONLY')),'DATABASE_PERMISSIONS');
 assert.equal(databaseFailureCode(Error('Server returned HTTP status 404')),'DATABASE_ENDPOINT');
 const cyclic={};cyclic.cause=cyclic;assert.equal(databaseFailureCode(cyclic),'DATABASE_UNAVAILABLE');
});

test('database settings strip surrounding whitespace/quotes without rewriting contents',async()=>{
 const { cleanDatabaseSetting }=await import('../src/lib/database-config.ts');
 assert.equal(cleanDatabaseSetting('  "libsql://example.turso.io"\n'),'libsql://example.turso.io');
 assert.equal(cleanDatabaseSetting(" 'token.parts.signature' "),'token.parts.signature');
 assert.equal(cleanDatabaseSetting(undefined),'');
 assert.equal(cleanDatabaseSetting('a.b\nc.d'),'a.b\nc.d');
});
