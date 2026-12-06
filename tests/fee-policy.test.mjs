import test from 'node:test';
import assert from 'node:assert/strict';
import {currentFeePolicy,DEFAULT_FEE_POLICY,feePolicySchema,sellerCommission} from '../src/lib/fee-policy.ts';
import {buyerServiceFee} from '../src/lib/pricing.ts';
import {requireSuperAdmin} from '../src/lib/admin-security.ts';
test('fee policy is validated, versioned and latest policy takes effect',()=>{
 assert.deepEqual(currentFeePolicy({auditLogs:[]}),DEFAULT_FEE_POLICY);
 const policy={buyerRate:0.1,buyerMinimum:3,sellerRate:0.3};
 const value=currentFeePolicy({auditLogs:[{id:'one',action:'fee_policy_changed',policy},{id:'other',action:'unrelated'}]});
 assert.equal(currentFeePolicy({auditLogs:[{id:'new',revision:2,action:'fee_policy_changed',policy},{id:'old',revision:1,action:'fee_policy_changed',policy:{...policy,buyerRate:0.2}}]}).version,'new');
 assert.equal(value.version,'one');assert.equal(buyerServiceFee(100,value),10);assert.equal(buyerServiceFee(5,value),3);
 assert.equal(buyerServiceFee(100,{buyerRate:0,buyerMinimum:0}),0);
 for(const bad of [{...policy,buyerRate:-1},{...policy,sellerRate:1},{...policy,buyerMinimum:0.001}])assert.equal(feePolicySchema.safeParse(bad).success,false);
});
test('seller release uses locked checkout commission, with historical default for legacy orders',()=>{
 assert.equal(sellerCommission({price:100,extrasTotal:0,sellerCommission:30,sellerCommissionRate:0.3}),30);
 assert.equal(sellerCommission({price:100,extrasTotal:0,sellerCommission:0,sellerCommissionRate:0}),0);
 assert.equal(sellerCommission({price:100,extrasTotal:0}),20);
});
test('ordinary admins, buyers, and spoofed standalone flags do not have Super Admin permission',()=>{
 for(const user of [null,{role:'BUYER',isSuperAdmin:true},{role:'ADMIN'},{role:'SELLER',isSuperAdmin:true}])assert.throws(()=>requireSuperAdmin(user));
 requireSuperAdmin({role:'ADMIN',isSuperAdmin:true});
});
