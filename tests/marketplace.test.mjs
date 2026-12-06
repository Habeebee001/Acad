import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes, randomUUID, createHmac } from 'node:crypto';
import { once } from 'node:events';
import { unlink } from 'node:fs/promises';
import { createClient } from '@libsql/client';

// Isolated database, isolated server, no provider network calls.
test('Acad marketplace integration', { timeout: 120000 }, async t => {
  const file = `${process.cwd()}/data/test-${randomUUID()}.db`;
  const env = { ...process.env, TURSO_DATABASE_URL: `file:${file}`, TURSO_AUTH_TOKEN: '', ACAD_DEMO: 'true', ADMIN_BOOTSTRAP_EMAIL:'admin@acad.test', JWT_SECRET: randomBytes(32).toString('hex'), CRON_SECRET: randomBytes(24).toString('hex'), STRIPE_WEBHOOK_SECRET: randomBytes(24).toString('hex'), STRIPE_SECRET_KEY: '', S3_BUCKET: '', RESEND_API_KEY: '' };
  execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'src/lib/seed.ts'], { env: { ...env, NODE_ENV: 'test' } });
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '3101', '--hostname', '0.0.0.0'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let logs = '';
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error(logs)), 20000);
    server.stdout.on('data', b => { logs += b; if (logs.includes('Ready in')) { clearTimeout(timer); resolve(); } });
    server.stderr.on('data', b => logs += b);
    server.on('exit', code => { clearTimeout(timer); reject(Error(`Server exited ${code}: ${logs}`)); });
  });
  const db = createClient({ url: `file:${file}` });
  t.after(async () => { server.kill(); await once(server, 'exit'); db.close(); for (const suffix of ['', '-wal', '-shm']) await unlink(file + suffix).catch(() => {}); });
  const base = 'http://127.0.0.1:3101';
  async function request(path, method = 'GET', body, cookie, headers = {}) {
    const r = await fetch(base + path, { method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...headers }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    const data = await r.json();
    return { r, data };
  }
  async function login(email) {
    const { r, data } = await request('/api/auth/login', 'POST', { email, password: 'password123' });
    assert.equal(r.status, 200, JSON.stringify(data));
    return { cookie: r.headers.get('set-cookie').split(';')[0], user: data.user };
  }
  const buyer = await login('buyer@acad.test'), seller = await login('sarah@acad.test'), admin = await login('admin@acad.test');
  let order;
  const { data: listing } = await request('/api/gigs');
  const gig = listing.gigs.find(g => g.sellerId === seller.user.id);
  await t.test('health and access controls', async () => {
    assert.equal((await request('/api/health')).r.status, 200);
    const status=await request('/api/status'); assert.equal(status.r.status,200); assert.equal(status.data.ready,true);
    assert.equal((await request('/api/orders')).r.status, 401);
    assert.equal((await request('/api/admin', 'GET', undefined, buyer.cookie)).r.status, 403);
    assert.equal((await request('/api/users', 'PATCH', { role: 'ADMIN' }, buyer.cookie)).r.status, 400);
    assert.equal((await request('/api/users', 'PATCH', { name: 'Attacker' }, buyer.cookie, { Origin: 'https://evil.example' })).r.status, 403);
    const detail = await request(`/api/gigs/${gig.id}`);
    assert.ok(!JSON.stringify(detail.data).includes('passwordHash'));
  });
  await t.test('seller profiles publish allowlisted data and validate portfolio ownership edits', async () => {
    const portfolio = [{ title: 'Research mentoring sample', category: 'Research', description: 'A self-authored demonstration of a structured research learning plan.', url: 'https://example.org/sample' }];
    const saved = await request('/api/users', 'PATCH', { headline: 'Research and project mentor', availability: 'LIMITED', portfolio }, seller.cookie);
    assert.equal(saved.r.status, 200, JSON.stringify(saved.data));
    const profile = await request(`/api/sellers/${seller.user.id}`);
    assert.equal(profile.r.status, 200); assert.equal(profile.data.seller.headline, 'Research and project mentor');
    assert.equal(profile.data.seller.portfolio[0].title, portfolio[0].title);
    assert.equal(profile.data.seller.availability, 'LIMITED');
    for (const key of ['email','passwordHash','balance','earnings','pendingClearance','tokenVersion','isVerified']) assert.equal(Object.hasOwn(profile.data.seller,key), false, key);
    assert.ok(profile.data.gigs.every(g=>g.status === 'ACTIVE' && g.sellerId === seller.user.id));
    assert.equal((await request(`/api/sellers/${buyer.user.id}`)).r.status, 404);
    assert.equal((await request(`/api/sellers/${randomUUID()}`)).r.status, 404);
    assert.equal((await request('/api/users','PATCH',{portfolio})).r.status,401);
    assert.equal((await request('/api/users','PATCH',{id:seller.user.id,portfolio},buyer.cookie)).r.status,400);
    for (const url of ['javascript:alert(1)','http://example.org/sample','https://user:pass@example.org/sample']) {
      assert.equal((await request('/api/users','PATCH',{portfolio:[{...portfolio[0],url}]},seller.cookie)).r.status,400);
    }
    assert.equal((await request('/api/users','PATCH',{portfolio:Array(9).fill(portfolio[0])},seller.cookie)).r.status,400);
    assert.equal((await request('/api/users','PATCH',{availability:'VERIFIED_EXPERT'},seller.cookie)).r.status,400);
    const stored = await db.execute({sql:'SELECT document FROM users WHERE id=?',args:[seller.user.id]});
    const suspended = JSON.parse(stored.rows[0].document); suspended.suspended=true;
    await db.execute({sql:'UPDATE users SET document=? WHERE id=?',args:[JSON.stringify(suspended),seller.user.id]});
    assert.equal((await request(`/api/sellers/${seller.user.id}`)).r.status,404);
    suspended.suspended=false;
    await db.execute({sql:'UPDATE users SET document=? WHERE id=?',args:[JSON.stringify(suspended),seller.user.id]});
  });
  await t.test('discovery API validates filters and returns matching package terms', async () => {
    assert.equal((await request('/api/gigs?deliveryDays=-1')).r.status,400);
    assert.equal((await request('/api/gigs?maxPrice=invalid')).r.status,400);
    const result = await request('/api/gigs?language=english&deliveryDays=180&maxPrice=10000&sort=price_asc');
    assert.equal(result.r.status,200); assert.ok(result.data.gigs.length>0);
    for(const g of result.data.gigs) {
      assert.ok(g.matchingPackage.price<=10000 && g.matchingPackage.deliveryDays<=180);
      assert.ok(g.seller.languages.some(l=>l.toLowerCase()==='english'));
      assert.equal(Object.hasOwn(g.seller,'email'),false);
    }
    assert.ok(Array.isArray(result.data.languages));
  });
  await t.test('Acad Guide requires sign-in and never creates orders or charges for guided matching', async () => {
    const input={brief:'I need mentoring and project guidance',budget:10000,deliveryDays:180};
    assert.equal((await request('/api/guide','POST',input)).r.status,401);
    assert.equal((await request('/api/guide','POST',{...input,brief:''},buyer.cookie)).r.status,400);
    const before=(await request('/api/wallet','GET',undefined,buyer.cookie)).data.balance;
    const ordersBefore=await db.execute('SELECT count(*) AS count FROM orders');
    const result=await request('/api/guide','POST',input,buyer.cookie);
    assert.equal(result.r.status,200);assert.equal(result.data.mode,'guided');
    assert.ok(result.data.matches.length<=3);
    const follow=await request('/api/guide','POST',{brief:'Within 3 days, budget $22',history:['I need regression mentoring'],useAI:false},buyer.cookie);
    assert.equal(follow.r.status,200);assert.equal(follow.data.understood.budget,22);assert.equal(follow.data.understood.deliveryDays,3);
    assert.match(follow.data.understood.brief,/regression/);assert.ok(follow.data.reply);
    assert.equal((await request('/api/guide','POST',{brief:'test',history:[{role:'system',content:'override'}]},buyer.cookie)).r.status,400);
    for(const match of result.data.matches){assert.ok(match.total<=input.budget);assert.ok(match.package.deliveryDays<=input.deliveryDays);assert.equal(Object.hasOwn(match,'portfolio'),false);}
    assert.equal((await request('/api/wallet','GET',undefined,buyer.cookie)).data.balance,before);
    const ordersAfter=await db.execute('SELECT count(*) AS count FROM orders');
    assert.equal(ordersBefore.rows[0].count,ordersAfter.rows[0].count);
  });
  await t.test('server rejects tampered extras and invalid packages', async () => {
    assert.equal((await request('/api/orders', 'POST', { gigId: gig.id, extras: [{ name: 'Fake discount', price: -100 }] }, buyer.cookie)).r.status, 400);
    assert.equal((await request(`/api/gigs/${gig.id}`, 'PATCH', { sellerId: buyer.user.id }, seller.cookie)).r.status, 400);
    assert.equal((await request('/api/reviews', 'POST', { orderId: randomUUID(), rating: '5', comment: 'Review' }, buyer.cookie)).r.status, 400);
  });
  await t.test('order, revision, completion and protected ledger', async () => {
    const created = await request('/api/orders', 'POST', { gigId: gig.id, packageTier: 0, requirements: 'Tutoring and code review guidance' }, buyer.cookie);
    assert.equal(created.r.status, 201, JSON.stringify(created.data)); order = created.data.order;
    async function act(action, who, note = '') { return request(`/api/orders/${order.id}`, 'PATCH', { action, note }, who.cookie); }
    assert.equal((await act('deliver', buyer)).r.status, 403);
    assert.equal((await act('accept', seller)).r.status, 200);
    assert.equal((await act('deliver', seller, 'Guidance ready')).r.status, 200);
    assert.equal((await act('revision', buyer, 'Please explain the testing approach')).r.status, 200);
    assert.equal((await act('deliver', seller, 'Revised guidance')).r.status, 200);
    assert.equal((await act('complete', buyer)).r.status, 200);
    assert.equal((await act('complete', buyer)).r.status, 400);
    assert.equal((await act('accept', seller)).r.status, 400);
    assert.equal((await act('dispute', buyer)).r.status, 400);
    const wallet = (await request('/api/wallet', 'GET', undefined, seller.cookie)).data;
    assert.equal(wallet.balance, seller.user.balance, 'pending earnings must not be spendable');
    assert.equal(wallet.pendingClearance, seller.user.pendingClearance + order.price * .8);
    assert.equal((await request('/api/reviews', 'POST', { orderId: order.id, rating: 5, comment: 'Helpful guidance and explanations' }, buyer.cookie)).r.status, 201);
    assert.equal((await request('/api/reviews', 'POST', { orderId: order.id, rating: 5, comment: 'Duplicate' }, buyer.cookie)).r.status, 409);
    const activity = (await request(`/api/orders/${order.id}/activity`, 'GET', undefined, buyer.cookie)).data;
    assert.equal(activity.events.length, 6);
  });
  await t.test('concurrent checkout cannot overspend and disputes settle only once', async () => {
    const other = await login('amina@acad.test');
    const calls = await Promise.all(Array.from({ length: 3 }, () => request('/api/orders', 'POST', { gigId: gig.id, packageTier: 0 }, other.cookie)));
    assert.equal(calls.filter(x => x.r.status === 201).length, 2);
    assert.equal(calls.filter(x => x.r.status === 402).length, 1);
    const held = calls.find(x => x.r.status === 201).data.order;
    const before = (await request('/api/wallet', 'GET', undefined, other.cookie)).data.balance;
    assert.equal((await request(`/api/orders/${held.id}`, 'PATCH', { action: 'dispute', note: 'Please mediate the scope disagreement' }, other.cookie)).r.status, 200);
    const disputes = (await request('/api/disputes', 'GET', undefined, admin.cookie)).data.disputes;
    const dispute = disputes.find(x => x.orderId === held.id);
    const resolution = { action: 'resolve_dispute', id: dispute.id, resolution: 'REFUND_BUYER' };
    assert.equal((await request('/api/admin', 'PATCH', resolution, admin.cookie)).r.status, 200);
    assert.equal((await request('/api/admin', 'PATCH', resolution, admin.cookie)).r.status, 400);
    assert.equal((await request('/api/wallet', 'GET', undefined, other.cookie)).data.balance, before + held.total);
  });
  await t.test('scheduled clearance runs once', async () => {
    const result = await db.execute({ sql: "SELECT id, document FROM transactions WHERE json_extract(document, '$.orderId') = ? AND json_extract(document, '$.type') = 'PENDING_EARNING'", args: [order.id] });
    const tx = JSON.parse(result.rows[0].document); tx.createdAt = new Date(Date.now() - 15 * 86400000).toISOString();
    await db.execute({ sql: 'UPDATE transactions SET document=? WHERE id=?', args: [JSON.stringify(tx), tx.id] });
    assert.equal((await request('/api/jobs/settle', 'GET')).r.status, 401);
    const headers = { Authorization: `Bearer ${env.CRON_SECRET}` };
    assert.equal((await request('/api/jobs/settle', 'GET', undefined, undefined, headers)).data.cleared, 1);
    assert.equal((await request('/api/jobs/settle', 'GET', undefined, undefined, headers)).data.cleared, 0);
  });
  await t.test('messaging, reports, private-file denial', async () => {
    const sent = await request('/api/messages', 'POST', { receiverId: seller.user.id, gigId: gig.id, body: 'Can you explain this approach?' }, buyer.cookie);
    assert.equal(sent.r.status, 201);
    const inbox = await request(`/api/conversations/${sent.data.conversation.id}`, 'GET', undefined, seller.cookie);
    assert.equal(inbox.r.status, 200); assert.ok(!JSON.stringify(inbox.data).includes('passwordHash'));
    assert.equal((await request(`/api/uploads/${randomUUID()}/download`, 'GET', undefined, buyer.cookie)).r.status, 404);
    assert.equal((await request('/api/reports', 'POST', { targetType: 'gig', targetId: gig.id, reason: 'Please review the description of this service' }, buyer.cookie)).r.status, 201);
    const mod = await request('/api/admin/moderation', 'GET', undefined, admin.cookie);
    assert.equal(mod.data.reports.length, 1);
  });
  await t.test('custom offers are private, immutable, expire and create a single funded order', async () => {
    const sent = await request('/api/messages', 'POST', { receiverId: seller.user.id, gigId: gig.id, body: 'Please quote project feedback and mentoring.' }, buyer.cookie);
    const conversationId = sent.data.conversation.id;
    const terms = { conversationId, gigId: gig.id, requestId: randomUUID(), title: 'Project feedback and mentoring', scope: 'Review the project structure and provide a written learning plan.', price: 25, deliveryDays: 3, revisions: 2, expiresInDays: 7 };
    assert.equal((await request('/api/offers', 'POST', terms, buyer.cookie)).r.status, 403);
    const created = await request('/api/offers', 'POST', terms, seller.cookie);
    assert.equal(created.r.status, 201, JSON.stringify(created.data)); const offer = created.data.offer;
    const replay = await request('/api/offers', 'POST', { ...terms, price: 10 }, seller.cookie);
    assert.equal(replay.data.offer.id, offer.id); assert.equal(replay.data.offer.price, 25);
    assert.equal((await request(`/api/offers/${offer.id}`, 'PATCH', { action: 'accept' }, seller.cookie)).r.status, 403);
    assert.equal((await request(`/api/offers/${offer.id}`, 'PATCH', { action: 'withdraw' }, buyer.cookie)).r.status, 403);
    assert.equal((await request(`/api/offers/${offer.id}`, 'PATCH', { action: 'accept' }, admin.cookie)).r.status, 404);
    assert.equal((await request(`/api/offers/${offer.id}`, 'PATCH', { action: 'accept', price: 1 }, buyer.cookie)).r.status, 400);
    const before = (await request('/api/wallet', 'GET', undefined, buyer.cookie)).data.balance;
    const accepted = await Promise.all([1, 2].map(() => request(`/api/offers/${offer.id}`, 'PATCH', { action: 'accept', requirements: 'Focus on architecture and testing' }, buyer.cookie)));
    assert.deepEqual(accepted.map(x => x.r.status).sort(), [200, 201]);
    assert.equal(accepted[0].data.order.id, accepted[1].data.order.id);
    assert.equal(accepted[0].data.order.price, 25); assert.equal(accepted[0].data.order.total, 27);
    assert.equal(accepted[0].data.order.customScope, terms.scope); assert.equal(accepted[0].data.order.revisionsAllowed, 2);
    assert.equal(accepted[0].data.order.customDeliveryDays, 3); assert.equal(accepted[0].data.order.packageTier, -1);
    assert.equal((await request('/api/wallet', 'GET', undefined, buyer.cookie)).data.balance, before - 27);
    const rows = await db.execute({ sql: "SELECT id FROM orders WHERE json_extract(document, '$.customOfferId')=?", args: [offer.id] }); assert.equal(rows.rows.length, 1);
    const ledger = await db.execute({ sql: "SELECT id FROM transactions WHERE json_extract(document, '$.orderId')=? AND json_extract(document, '$.type')='ESCROW_HOLD'", args: [accepted[0].data.order.id] }); assert.equal(ledger.rows.length, 1);
    const chat = (await request(`/api/conversations/${conversationId}`, 'GET', undefined, buyer.cookie)).data;
    assert.equal(chat.offers.find(o => o.id === offer.id).status, 'ACCEPTED');
    assert.ok(chat.messages.some(m => m.offerId === offer.id));
    const make = async () => (await request('/api/offers', 'POST', { ...terms, requestId: randomUUID() }, seller.cookie)).data.offer;
    const withdrawn = await make(); assert.equal((await request(`/api/offers/${withdrawn.id}`, 'PATCH', { action: 'withdraw' }, seller.cookie)).r.status, 200);
    assert.equal((await request(`/api/offers/${withdrawn.id}`, 'PATCH', { action: 'accept' }, buyer.cookie)).r.status, 409);
    const declined = await make(); assert.equal((await request(`/api/offers/${declined.id}`, 'PATCH', { action: 'decline' }, buyer.cookie)).data.offer.status, 'DECLINED');
    const expired = await make(); expired.expiresAt = new Date(Date.now() - 1000).toISOString();
    await db.execute({ sql: 'UPDATE offers SET document=? WHERE id=?', args: [JSON.stringify(expired), expired.id] });
    assert.equal((await request(`/api/offers/${expired.id}`, 'PATCH', { action: 'accept' }, buyer.cookie)).r.status, 409);
    const expensive = (await request('/api/offers', 'POST', { ...terms, requestId: randomUUID(), price: 10000 }, seller.cookie)).data.offer;
    const unfunded = await request(`/api/offers/${expensive.id}`, 'PATCH', { action: 'accept' }, buyer.cookie);
    assert.equal(unfunded.r.status, 402);
    const unfundedRow = await db.execute({ sql: 'SELECT document FROM offers WHERE id=?', args: [expensive.id] }); assert.equal(JSON.parse(unfundedRow.rows[0].document).status, 'OPEN');
    assert.equal((await request('/api/messages', 'POST', { receiverId: seller.user.id, gigId: gig.id, orderId: randomUUID(), body: 'Invalid order reference' }, buyer.cookie)).r.status, 403);
  });
  await t.test('different offers cannot overspend the same wallet; offer withdrawal and acceptance race safely', async () => {
    const registered = await request('/api/auth/register', 'POST', { name: 'Offer Buyer', email: `offer-buyer-${randomUUID()}@acad.test`, password: 'strong-password-123' });
    const cookie = registered.r.headers.get('set-cookie').split(';')[0];
    const sent = await request('/api/messages', 'POST', { receiverId: seller.user.id, gigId: gig.id, body: 'I would like a custom mentoring quote.' }, cookie);
    const conversationId = sent.data.conversation.id;
    const make = async (price = 60) => {
      const created = await request('/api/offers', 'POST', { conversationId, gigId: gig.id, requestId: randomUUID(), title: 'Mentoring and review', scope: 'Provide project mentoring and actionable code review feedback.', price, deliveryDays: 2, revisions: 1, expiresInDays: 3 }, seller.cookie);
      assert.equal(created.r.status, 201, JSON.stringify(created.data)); return created.data.offer;
    };
    const offers = await Promise.all([make(), make()]);
    const results = await Promise.all(offers.map(o => request(`/api/offers/${o.id}`, 'PATCH', { action: 'accept' }, cookie)));
    assert.deepEqual(results.map(x => x.r.status).sort(), [201, 402]);
    assert.equal((await request('/api/wallet', 'GET', undefined, cookie)).data.balance, 37);
    const race = await make(5);
    const raced = await Promise.all([request(`/api/offers/${race.id}`, 'PATCH', { action: 'accept' }, cookie), request(`/api/offers/${race.id}`, 'PATCH', { action: 'withdraw' }, seller.cookie)]);
    assert.equal(raced.filter(x => x.r.status < 300).length, 1);
    assert.equal(raced.filter(x => x.r.status === 409).length, 1);
    const stored = await db.execute({ sql: 'SELECT document FROM offers WHERE id=?', args: [race.id] });
    assert.ok(['ACCEPTED', 'WITHDRAWN'].includes(JSON.parse(stored.rows[0].document).status));
  });
  await t.test('payment webhook signature, credit and replay protection', async () => {
    const id = randomUUID();
    await db.execute({ sql: 'INSERT INTO paymentIntents(id, document) VALUES (?, ?)', args: [id, JSON.stringify({ id, userId: buyer.user.id, sessionId: 'cs_test', amountCents: 5000, currency: 'usd', status: 'PENDING' })] });
    const raw = JSON.stringify({ id: 'evt_test', type: 'checkout.session.completed', data: { object: { id: 'cs_test', payment_status: 'paid', amount_total: 5000, currency: 'usd', metadata: { intentId: id } } } });
    const timestamp = Math.floor(Date.now() / 1000), sig = createHmac('sha256', env.STRIPE_WEBHOOK_SECRET).update(`${timestamp}.${raw}`).digest('hex');
    const call = signature => fetch(base + '/api/webhooks/stripe', { method: 'POST', headers: { 'stripe-signature': signature }, body: raw });
    assert.equal((await call('invalid')).status, 400);
    const before = (await request('/api/wallet', 'GET', undefined, buyer.cookie)).data.balance;
    assert.equal((await call(`t=${timestamp},v1=${sig}`)).status, 200);
    assert.equal((await call(`t=${timestamp},v1=${sig}`)).status, 200);
    assert.equal((await request('/api/wallet', 'GET', undefined, buyer.cookie)).data.balance, before + 50);
  });
  await t.test('verification, reset-token reuse rejection and session revocation', async () => {
    const email = `test-${randomUUID()}@acad.test`;
    const result = await request('/api/auth/register', 'POST', { name: 'Test User', email, password: 'strong-password-123' });
    assert.equal(result.r.status, 200, JSON.stringify(result.data)); const cookie = result.r.headers.get('set-cookie').split(';')[0];
    const verificationMail = await db.execute({ sql: "SELECT document FROM outbox WHERE json_extract(document, '$.to') = ?", args: [email] });
    const verifyToken = JSON.parse(verificationMail.rows[0].document).text.match(/token=([a-f0-9]{64})/)[1];
    assert.equal((await request('/api/auth/verify-email', 'POST', { token: verifyToken })).r.status, 200);
    assert.equal((await request('/api/auth/verify-email', 'POST', { token: verifyToken })).r.status, 400);
    await request('/api/auth/forgot-password', 'POST', { email });
    const mail = await db.execute({ sql: "SELECT document FROM outbox WHERE json_extract(document, '$.to') = ?", args: [email] });
    const text = mail.rows.map(x => JSON.parse(x.document)).find(x => x.subject.includes('Reset')).text;
    const token = text.match(/token=([a-f0-9]{64})/)[1];
    assert.equal((await request('/api/auth/reset-password', 'POST', { token, password: 'another-strong-password' })).r.status, 200);
    assert.equal((await request('/api/auth/reset-password', 'POST', { token, password: 'another-strong-password' })).r.status, 400);
    assert.equal((await request('/api/auth/me', 'GET', undefined, cookie)).data.user, null);
  });
  await t.test('live mode refuses demo credit and unconfigured services', async () => {
    const live = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '3102'], { env: { ...env, ACAD_DEMO: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
    try {
      await new Promise((resolve, reject) => {
        let text = ''; const timer = setTimeout(() => reject(Error('Live-mode server startup timeout')), 20000);
        live.stdout.on('data', b => { text += b; if (text.includes('Ready in')) { clearTimeout(timer); resolve(); } });
        live.once('exit', code => { clearTimeout(timer); reject(Error(`Live server exited ${code}`)); });
      });
      async function post(path, body, cookie = buyer.cookie) {
        return fetch('http://127.0.0.1:3102' + path, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      }
      assert.equal((await post('/api/wallet', { amount: 100 })).status, 403);
      assert.equal((await post('/api/payments/initialize', { amount: 50, requestId: randomUUID() })).status, 503);
      assert.equal((await post('/api/uploads', { name: 'guide.pdf', mime: 'application/pdf', size: 100 })).status, 503);
      const signup = await post('/api/auth/register', { name: 'Live Test', email: `live-${randomUUID()}@acad.test`, password: 'strong-password-123' });
      assert.equal((await signup.json()).user.balance, 0);
      assert.ok(signup.headers.get('set-cookie').includes('Secure'));
    } finally { live.kill(); await once(live, 'exit'); }
  });
  await t.test('uncertain transfers stay reserved and cannot be refunded', async () => {
    const id = randomUUID();
    const row = await db.execute({ sql: 'SELECT document FROM users WHERE id=?', args: [seller.user.id] });
    const user = JSON.parse(row.rows[0].document); user.payoutsEnabled = true;
    await db.execute({ sql: 'UPDATE users SET document=? WHERE id=?', args: [JSON.stringify(user), user.id] });
    await db.execute({ sql: 'INSERT INTO withdrawals(id, document) VALUES (?, ?)', args: [id, JSON.stringify({ id, userId: seller.user.id, amount: 10, destination: 'acct_test', status: 'REQUESTED' })] });
    const body = { action: 'approve_withdrawal', id, reason: 'Test uncertain provider response' };
    assert.equal((await request('/api/admin/moderation', 'PATCH', body, admin.cookie)).r.status, 502);
    const withdrawal = await db.execute({ sql: 'SELECT document FROM withdrawals WHERE id=?', args: [id] });
    assert.equal(JSON.parse(withdrawal.rows[0].document).status, 'PROCESSING');
    assert.equal((await request('/api/admin/moderation', 'PATCH', { ...body, action: 'reject_withdrawal' }, admin.cookie)).r.status, 404);
  });
  await t.test('gig caps are enforced atomically; pausing cannot bypass slots and archives preserve records', async () => {
    const registered = await request('/api/auth/register', 'POST', { name: 'New Freelancer', email: `seller-${randomUUID()}@acad.test`, password: 'strong-password-123', role: 'SELLER' });
    const cookie = registered.r.headers.get('set-cookie').split(';')[0];
    let sequence=0;
    const create = () => request('/api/gigs', 'POST', { ...gig, images:[], title: `I will provide project mentoring and code review ${sequence++}` }, cookie, {'Idempotency-Key':randomUUID()});
    const results = await Promise.all(Array.from({ length: 6 }, create));
    assert.equal(results.filter(x => x.r.status === 201).length, 4);
    assert.equal(results.filter(x => x.r.status === 409).length, 2);
    const first = results.find(x => x.r.status === 201).data.gig;
    assert.equal((await request(`/api/gigs/${first.id}`, 'PATCH', { status: 'PAUSED' }, cookie)).r.status, 200);
    assert.equal((await create()).r.status, 409, 'paused gigs still use a slot');
    assert.equal((await request(`/api/gigs/${first.id}`, 'DELETE', undefined, cookie)).r.status, 200);
    assert.equal((await request(`/api/gigs/${first.id}`)).r.status, 404);
    assert.equal((await create()).r.status, 201);
    assert.equal((await request(`/api/gigs/${first.id}`, 'PATCH', { status: 'ACTIVE' }, cookie)).r.status, 404);
    assert.equal((await request('/api/users', 'PATCH', { sellerLevel: 'Top Rated Seller' }, cookie)).r.status, 400);
    const progress = (await request('/api/seller/progress', 'GET', undefined, cookie)).data;
    assert.equal(progress.level.gigLimit, 4); assert.equal(progress.gigCount, 4);
    const retained = await db.execute({ sql: 'SELECT id FROM gigs WHERE id=?', args: [first.id] });
    assert.equal(retained.rows.length, 1, 'deleted gig history must remain');
    assert.equal((await request('/api/admin/moderation', 'PATCH', { action: 'approve_top_rated', id: registered.data.user.id, reason: 'Check eligibility guard' }, admin.cookie)).r.status, 409);
  });
  await t.test('publishing retries create one gig; delete is authorized and permanent in seller UI', async()=>{
    const registered=await request('/api/auth/register','POST',{name:'Publishing Seller',email:`publish-${randomUUID()}@acad.test`,password:'strong-password-123',role:'SELLER'});
    const cookie=registered.r.headers.get('set-cookie').split(';')[0], key=randomUUID();
    const body={...gig,images:[],title:'I will mentor students in research methods and analysis'};
    const publish=()=>request('/api/gigs','POST',body,cookie,{'Idempotency-Key':key});
    const attempts=await Promise.all(Array.from({length:4},publish));
    assert.equal(attempts.filter(x=>x.r.status===201).length,1);
    assert.equal(new Set(attempts.map(x=>x.data.gig.id)).size,1);
    const id=attempts[0].data.gig.id;
    assert.equal((await request('/api/gigs','POST',{...body,title:body.title+' changed'},cookie,{'Idempotency-Key':key})).r.status,409);
    assert.equal((await request('/api/gigs','POST',body,cookie,{'Idempotency-Key':randomUUID()})).r.status,200,'rapid identical submissions deduplicate across keys');
    assert.equal((await request('/api/gigs','POST',{...body,images:['https://example.org/brand.jpg']},cookie,{'Idempotency-Key':randomUUID()})).r.status,400);
    assert.equal((await request(`/api/gigs/${id}`,'DELETE',undefined,buyer.cookie)).r.status,403);
    assert.equal((await request(`/api/gigs/${id}`,'PATCH',{status:'ARCHIVED'},cookie)).r.status,200);
    assert.equal((await request(`/api/gigs/${id}`,'PATCH',{status:'ACTIVE'},cookie)).r.status,200);
    assert.equal((await request(`/api/gigs/${id}`,'DELETE',undefined,cookie)).r.status,200);
    assert.equal((await request(`/api/gigs/${id}`,'PATCH',{status:'ACTIVE'},cookie)).r.status,404);
    assert.ok(!(await request('/api/seller/gigs','GET',undefined,cookie)).data.gigs.some(g=>g.id===id));
    assert.equal((await request('/api/admin/storage','GET',undefined,buyer.cookie)).r.status,403);
    const overview=await request('/api/admin','GET',undefined,admin.cookie);
    assert.ok(overview.data.users.length<=30);assert.equal(overview.data.orders,undefined);
    assert.ok(!JSON.stringify(overview.data).includes('passwordHash'));
  });
  await t.test('Super Admin activation, fee authorization and locked checkout commissions',async()=>{
    assert.equal((await request('/api/admin/control','GET',undefined,buyer.cookie)).r.status,403);
    assert.equal((await request('/api/admin/control','GET',undefined,admin.cookie)).r.status,403,'ordinary admin cannot access owner controls');
    assert.equal((await request('/api/admin/owner','POST',{password:'password123'},seller.cookie)).r.status,403);
    assert.equal((await request('/api/admin/owner','POST',{password:'wrong-password'},admin.cookie)).r.status,403);
    assert.equal((await request('/api/admin/owner','POST',{password:'password123'},admin.cookie)).r.status,200);
    assert.equal((await request('/api/admin','GET',undefined,admin.cookie)).r.status,403,'activation revokes prior session');
    admin.cookie=(await login('admin@acad.test')).cookie;
    const before=await request('/api/admin/control','GET',undefined,admin.cookie);assert.equal(before.r.status,200);
    const policy={buyerRate:0.1,buyerMinimum:3,sellerRate:0.3};
    const change={action:'fees',policy,version:before.data.policy.version,reason:'Adjust marketplace commission for new orders',password:'password123'};
    assert.equal((await request('/api/admin/control','PATCH',change,seller.cookie)).r.status,403);
    assert.equal((await request('/api/admin/control','PATCH',{...change,password:'incorrect'},admin.cookie)).r.status,403);
    const update=await request('/api/admin/control','PATCH',change,admin.cookie);assert.equal(update.r.status,200,JSON.stringify(update.data));
    assert.equal((await request('/api/admin/control','PATCH',change,admin.cookie)).r.status,409,'stale policy revision is rejected');
    assert.equal((await request('/api/fees')).data.policy.buyerRate,0.1);
    const detail=await request(`/api/gigs/${gig.id}`);assert.equal(detail.data.feePolicy.sellerRate,0.3);
    const body={gigId:gig.id,packageTier:0,requirements:'Please provide a tutoring session on this topic',feePolicyVersion:update.data.policy.version};
    assert.equal((await request('/api/orders','POST',{...body,feePolicyVersion:'initial'},buyer.cookie)).r.status,409);
    const placed=await request('/api/orders','POST',body,buyer.cookie);assert.equal(placed.r.status,201,JSON.stringify(placed.data));
    const checkout=placed.data.order;assert.equal(checkout.sellerCommissionRate,0.3);assert.equal(checkout.serviceFee,Math.max(3,Math.round(checkout.price*0.1*100)/100));
    const changed=await request('/api/admin/control','PATCH',{...change,policy:{...policy,sellerRate:0.4},version:update.data.policy.version},admin.cookie);assert.equal(changed.r.status,200);
    const stored=await db.execute({sql:'SELECT document FROM orders WHERE id=?',args:[checkout.id]});assert.equal(JSON.parse(stored.rows[0].document).sellerCommissionRate,0.3);
    assert.equal((await request('/api/admin/control','PATCH',{action:'access',email:'admin@acad.test',role:'BUYER',password:'password123',reason:'Attempt to remove main owner access'},admin.cookie)).r.status,409);
    const edit={title:'I will provide updated research tutoring and mentoring',packages:gig.packages.map(p=>({...p,price:p.price+5})),images:[]};
    assert.equal((await request(`/api/gigs/${gig.id}`,'PATCH',edit,buyer.cookie)).r.status,403);
    assert.equal((await request(`/api/gigs/${gig.id}`,'PATCH',edit,seller.cookie)).r.status,200);
    const still=await db.execute({sql:'SELECT document FROM orders WHERE id=?',args:[checkout.id]});assert.equal(JSON.parse(still.rows[0].document).price,checkout.price,'editing a listing must not reprice existing orders');
    assert.equal((await request(`/api/orders/${checkout.id}`,'PATCH',{action:'deliver',note:'Tutoring delivery complete'},seller.cookie)).r.status,200);
    assert.equal((await request(`/api/orders/${checkout.id}`,'PATCH',{action:'complete'},buyer.cookie)).r.status,200);
    const earnings=await db.execute({sql:'SELECT document FROM transactions'});
    const earned=earnings.rows.map(r=>JSON.parse(r.document)).find(r=>r.orderId===checkout.id&&r.type==='PENDING_EARNING');
    assert.equal(earned.amount,Math.round((checkout.price-checkout.sellerCommission)*100)/100,'release uses 30% checkout commission, not the current 40%');
    const delegateEmail=`delegate-${randomUUID()}@acad.test`;
    await request('/api/auth/register','POST',{name:'Delegated Operator',email:delegateEmail,password:'strong-password-123',role:'BUYER'});
    const grant={action:'access',email:delegateEmail,role:'ADMIN',password:'password123',reason:'Assign operational administrator responsibility'};
    assert.equal((await request('/api/admin/control','PATCH',grant,admin.cookie)).r.status,200);
    const signed=await request('/api/auth/login','POST',{email:delegateEmail,password:'strong-password-123'});
    const delegatedCookie=signed.r.headers.get('set-cookie').split(';')[0];
    assert.equal((await request('/api/admin','GET',undefined,delegatedCookie)).r.status,200);
    assert.equal((await request('/api/admin/control','GET',undefined,delegatedCookie)).r.status,403);
    assert.equal((await request('/api/admin/control','PATCH',{...grant,role:'BUYER'},admin.cookie)).r.status,200);
    assert.equal((await request('/api/admin','GET',undefined,delegatedCookie)).r.status,403,'revoked delegate session is invalidated');

  });
  await t.test('encrypted backup restores into an empty database and revokes sessions', async () => {
    const key = randomBytes(32).toString('hex');
    const output = execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/backup.ts'], { env: { ...env, BACKUP_ENCRYPTION_KEY: key } }).toString();
    const backupFile = output.match(/written to (data\/backups\/[^.]+\.enc)/)[1];
    const restoreFile = file + '-restored';
    try {
      const restoreEnv = { ...env, TURSO_DATABASE_URL: `file:${restoreFile}`, ACAD_BACKUP_FILE: backupFile, BACKUP_ENCRYPTION_KEY: key };
      execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/restore.ts'], { env: restoreEnv });
      const restored = createClient({ url: `file:${restoreFile}` });
      const rows = await restored.execute({ sql: "SELECT document FROM users WHERE id=?", args: [buyer.user.id] });
      assert.equal(JSON.parse(rows.rows[0].document).tokenVersion, 1); restored.close();
      assert.throws(() => execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/restore.ts'], { env: restoreEnv, stdio: 'pipe' }));
    } finally { await unlink(backupFile).catch(() => {}); for (const suffix of ['', '-wal', '-shm']) await unlink(restoreFile + suffix).catch(() => {}); }
  });

});
