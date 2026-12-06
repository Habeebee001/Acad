import test from 'node:test';
import assert from 'node:assert/strict';
import {checkAdminBootstrap} from '../src/lib/admin-bootstrap.ts';
test('first-admin setup requires exact operator email, signed-in account and unused bootstrap',()=>{
 const user={id:'owner',email:'owner@example.com',role:'SELLER'},db={users:[user],auditLogs:[]};
 checkAdminBootstrap(db,user,'OWNER@example.com');
 assert.throws(()=>checkAdminBootstrap(db,user,''));assert.throws(()=>checkAdminBootstrap(db,null,'owner@example.com'));
 assert.throws(()=>checkAdminBootstrap(db,user,'other@example.com'));
 db.users.push({id:'admin',role:'ADMIN'});assert.throws(()=>checkAdminBootstrap(db,user,'owner@example.com'));db.users.pop();
 db.auditLogs.push({action:'admin_bootstrap_consumed'});assert.throws(()=>checkAdminBootstrap(db,user,'owner@example.com'));db.auditLogs=[];
 user.suspended=true;assert.throws(()=>checkAdminBootstrap(db,user,'owner@example.com'));
});
