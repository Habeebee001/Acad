import test from 'node:test';
import assert from 'node:assert/strict';
import { deadline, needsAction, nextStep, sortWorkspaceOrders } from '../src/lib/order-workspace.ts';
const base = { id: 'order', buyerId: 'buyer', sellerId: 'seller', status: 'IN_PROGRESS', dueDate: '2026-12-06T12:00:00Z' };
test('workspace next actions depend on participant and order status', () => {
 assert.equal(needsAction({...base,status:'DELIVERED'},'buyer'),true);
 assert.equal(needsAction({...base,status:'DELIVERED'},'seller'),false);
 assert.equal(needsAction({...base,status:'QUEUED'},'seller'),true);
 assert.equal(needsAction({...base,status:'REVISION_REQUESTED'},'buyer'),false);
 assert.equal(needsAction({...base,status:'QUEUED'},'admin'),false);
 assert.match(nextStep({...base,status:'DELIVERED'},'buyer'),/Review the delivery/);
 assert.match(nextStep({...base,status:'DISPUTED'},'seller'),/held pending resolution/);
 assert.match(nextStep(base,'admin'),/Administrative view/);
});
test('deadline uses review deadline for delivery and suppresses closed/disputed deadlines', () => {
 const now = Date.parse('2026-12-06T00:00:00Z');
 assert.equal(deadline(base,now).urgent,true);
 assert.equal(deadline(base,now+86400000).label,'Delivery overdue');
 const delivered = {...base,status:'DELIVERED', autoCompleteAt:'2026-12-09T12:00:00Z'};
 assert.equal(deadline(delivered,now).value,delivered.autoCompleteAt);
 assert.equal(deadline(delivered,now).urgent,false);
 for (const status of ['COMPLETED','CANCELLED','DISPUTED']) assert.equal(deadline({...base,status},now).value,null);
 assert.equal(deadline({...base,dueDate:'invalid'},now).value,null);
});
test('workspace orders prioritize participant actions without mutating source', () => {
 const orders = [{...base,id:'closed',status:'COMPLETED'}, {...base,id:'later',dueDate:'2026-12-08T12:00:00Z'}, {...base,id:'earlier'}, {...base,id:'review',status:'DELIVERED',autoCompleteAt:'2026-12-10T12:00:00Z'}];
 assert.deepEqual(sortWorkspaceOrders(orders,'buyer').map(o=>o.id),['review','earlier','later','closed']);
 assert.equal(orders[0].id,'closed');
});
