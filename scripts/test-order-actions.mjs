// What the admin can do to an order, on a real in-memory Postgres. Razorpay and Resend are replaced; nothing leaves this machine.
import assert from 'node:assert/strict';
import { createIsolatedDatabase } from './isolated-db.mjs';
import { load } from './test-commerce.mjs';

const { db } = await createIsolatedDatabase();
process.env.NEXT_PUBLIC_SITE_URL = 'https://shop.example';
const sql = async (parts, ...v) => (await db.query(parts.reduce((s, p, i) => s + (i ? `$${i}` : '') + p, ''), v)).rows;
const getOrder = async (id) => (await sql`select * from orders where id = ${id}`)[0] ?? null;
const getBook = async (slug) => (await sql`select * from books where slug = ${slug}`)[0] ?? null;
const logEvent = async (id, type, payload = {}) => { await sql`insert into events(order_id,type,payload) values(${id},${type},${JSON.stringify(payload)}::jsonb)`; };
const sent = []; let emailDown = false, settle = async () => false;
const email = load('src/lib/email.ts', { './db': {} });
const mocks = {
  './db': { sql, getOrder, getBook, logEvent },
  './email': { ...email, sendEmail: async (payload, key) => { if (emailDown) throw new Error('down'); sent.push({ to: payload.to, key }); return `mail_${sent.length}`; } },
  './settle': { settleFromRazorpay: (o) => settle(o) },
};
const { runOrderAction, missingFiles } = load('src/lib/order-actions.ts', mocks);
const { deliveryProblems } = load('src/lib/delivery-problems.ts');
const mail = async (id) => (await sql`select state, provider_id, attempts from email_delivery where order_id = ${id}`)[0];
const file = { file_url: 'private:a.tdl', file_format: 'TDL', file_sha256: 'a'.repeat(64) };
const add = (id, status, items = [{ slug: 'a', title: 'A', price: 100, ...file }]) => sql`insert into orders(id,email,name,items,subtotal,total,status) values(${id},'buyer@example.com','Buyer',${JSON.stringify(items)}::jsonb,100,100,${status})`;

try {
  await assert.rejects(() => runOrderAction('nope', 'check'), /not found/);
  await assert.rejects(() => runOrderAction("x' or 1=1", 'check'), /not found/);

  // Email: only once paid, sent again on request with a new key each time, never twice from a double click.
  await add('unpaid', 'created');
  await assert.rejects(() => runOrderAction('unpaid', 'email'), /once the order is paid/);
  await add('paid', 'fulfilled');
  assert.match(await runOrderAction('paid', 'email'), /sent to buyer@example.com/);
  assert.equal((await mail('paid')).state, 'sent');
  await assert.rejects(() => runOrderAction('paid', 'email'), /moment ago/, 'a double click sends one email');
  assert.equal(sent.length, 1);
  await sql`update email_delivery set sent_at = now() - interval '5 minutes' where order_id = 'paid'`;
  await runOrderAction('paid', 'email');
  assert.notEqual(sent[0].key, sent[1].key, 'a repeated key would be dropped by Resend');
  // A mistyped address is corrected on the order and recorded.
  await sql`update email_delivery set sent_at = now() - interval '5 minutes' where order_id = 'paid'`;
  await assert.rejects(() => runOrderAction('paid', 'email', { to: 'not an address' }), /valid email/);
  assert.match(await runOrderAction('paid', 'email', { to: 'right@example.com' }), /right@example.com/);
  assert.equal((await getOrder('paid')).email, 'right@example.com');
  assert.deepEqual((await sql`select payload from events where type = 'admin.order.email_changed'`)[0].payload, { from: 'buyer@example.com', to: 'right@example.com' });
  // A failed send says so, shows as failed, and can be pressed again at once.
  await add('mail-down', 'fulfilled');
  emailDown = true;
  const log = console.error; console.error = () => {};
  await assert.rejects(() => runOrderAction('mail-down', 'email'), /could not be sent/);
  assert.equal((await mail('mail-down')).state, 'manual');
  emailDown = false;
  await runOrderAction('mail-down', 'email');
  assert.equal((await mail('mail-down')).state, 'sent');

  // Check payment reports what Razorpay says.
  assert.match(await runOrderAction('unpaid', 'check'), /no payment has been received/);
  settle = async (o) => { await sql`update orders set status = 'fulfilled' where id = ${o.id}`; return true; };
  assert.match(await runOrderAction('unpaid', 'check'), /Payment found/);
  settle = async (o) => { await sql`update orders set status = 'refunded' where id = ${o.id}`; return true; };
  assert.match(await runOrderAction('unpaid', 'check'), /refunded/);
  await assert.rejects(() => runOrderAction('unpaid', 'check'), /nothing to check/);
  settle = async () => { throw new Error('timeout'); };
  await assert.rejects(() => runOrderAction('paid', 'check'), /Nothing was changed/);
  console.error = log;

  // Downloads: reset for paid orders only; revoked access stays revoked.
  await sql`insert into downloads(order_id, book_slug, count) values('paid','a',10)`;
  await sql`insert into downloads(order_id, book_slug, count, revoked_at) values('paid','gone',10,now())`;
  await runOrderAction('paid', 'reset-downloads');
  assert.deepEqual((await sql`select book_slug, count from downloads where order_id = 'paid' order by book_slug`).map((d) => d.count), [0, 10]);
  await assert.rejects(() => runOrderAction('unpaid', 'reset-downloads'), /Only a paid order/);

  // Missing files: filled from the product, or an exact reason why not.
  await sql`insert into books(slug,title,price_inr,file_url,file_format,file_sha256,release_approved,scan_status) values('has-file','Has file',100,'private:h.tdl','TDL',${'b'.repeat(64)},true,'clean')`;
  await sql`insert into books(slug,title,price_inr) values('no-file','No file',100)`;
  await add('gap', 'fulfilled', [{ slug: 'has-file', title: 'Has file', price: 100 }]);
  await add('gap2', 'fulfilled', [{ slug: 'no-file', title: 'No file', price: 100 }]);
  assert.equal(missingFiles((await getOrder('gap')).items).length, 1);
  await runOrderAction('gap', 'restore-files');
  assert.equal((await getOrder('gap')).items[0].file_url, 'private:h.tdl');
  await assert.rejects(() => runOrderAction('gap', 'restore-files'), /already in place/);
  await assert.rejects(() => runOrderAction('gap2', 'restore-files'), /"No file" has no file to give/);

  // Delivery problems: paid orders only, each with its cause. A fully delivered order is not listed.
  await add('stuck', 'paid');
  const problems = await deliveryProblems(sql, 50);
  assert.deepEqual(Object.fromEntries(problems.rows.map((r) => [r.id, r.why])), { stuck: 'not-delivered', gap2: 'file', gap: 'waiting' });

  // Refund: the full amount once, only when Razorpay confirms the payment. Razorpay is a fake here; no money can move.
  Object.assign(process.env, { RAZORPAY_KEY_ID: 'rzp_test_offline', RAZORPAY_KEY_SECRET: 'offline' });
  const realFetch = globalThis.fetch, pays = {}, refunds = []; let mode = 'ok';
  globalThis.fetch = async (url, options = {}) => {
    const id = /payments\/(pay_\w+)/.exec(String(url))?.[1];
    assert.ok(String(url).startsWith('https://api.razorpay.com/v1/payments/') && id, String(url));
    if (options.method !== 'POST') return Response.json(pays[id]);
    const body = JSON.parse(options.body); refunds.push([id, body.amount]);
    if (mode === 'refuse') return Response.json({ error: { description: 'Your account does not have enough balance to carry out the refund operation.' } }, { status: 400 });
    if (mode === 'timeout') throw new Error('timeout');
    pays[id].amount_refunded = body.amount;
    if (mode === 'timeout-after') throw new Error('timeout');
    return Response.json({ id: 'rfnd_1', payment_id: id, amount: body.amount, status: 'processed' });
  };
  const paidOrder = async (n) => {
    await add(`refund-${n}`, 'fulfilled');
    await sql`update orders set razorpay_order_id = ${`order_${n}`}, razorpay_payment_id = ${`pay_${n}`} where id = ${`refund-${n}`}`;
    await sql`insert into downloads(order_id, book_slug) values(${`refund-${n}`}, 'a')`;
    pays[`pay_${n}`] = { id: `pay_${n}`, order_id: `order_${n}`, amount: 100, currency: 'INR', status: 'captured', captured: true, amount_refunded: 0 };
    return `refund-${n}`;
  };
  const state = async (id) => [(await getOrder(id)).status, !!(await sql`select revoked_at from downloads where order_id = ${id}`)[0].revoked_at];
  const refund = (id, amount = '100') => runOrderAction(id, 'refund', { amount, reason: 'Bought twice' });
  const quiet = console.error; console.error = () => {};
  const one = await paidOrder('one');
  await assert.rejects(() => refund(one, '99'), /not the amount you confirmed/);
  await assert.rejects(() => refund(one, ''), /not the amount you confirmed/);
  assert.equal(refunds.length, 0, 'a wrong amount never reaches Razorpay');
  assert.match(await refund(one), /refunded through Razorpay/);
  assert.deepEqual([refunds, await state(one)], [[['pay_one', 100]], ['refunded', true]]);
  assert.equal((await sql`select payload from events where type = 'admin.order.refunded'`)[0].payload.reason, 'Bought twice');
  await assert.rejects(() => refund(one), /already refunded/);
  assert.equal(refunds.length, 1, 'a second press sends no money');
  // Refused: Razorpay's reason is shown and the customer keeps their files.
  const two = await paidOrder('two'); mode = 'refuse';
  await assert.rejects(() => refund(two), /Nothing was refunded.*enough balance/);
  assert.deepEqual(await state(two), ['fulfilled', false]);
  // No answer: only the payment itself decides whether it was refunded.
  mode = 'timeout';
  await assert.rejects(() => refund(two), /may still have gone through/);
  assert.deepEqual(await state(two), ['fulfilled', false]);
  mode = 'timeout-after';
  await refund(two);
  assert.deepEqual(await state(two), ['refunded', true]);
  // Already refunded inside Razorpay: the order catches up and nothing more is sent.
  const three = await paidOrder('three'); pays.pay_three.amount_refunded = 100; const before = refunds.length;
  assert.match(await refund(three), /no more money was sent/);
  assert.deepEqual([refunds.length, await state(three)], [before, ['refunded', true]]);
  await add('never-paid', 'created');
  await assert.rejects(() => refund('never-paid'), /Only an order paid/);
  await assert.rejects(() => refund('paid'), /Only an order paid/, 'no Razorpay reference, no refund');
  console.error = quiet; globalThis.fetch = realFetch;

  // Sign-in: correct passwords never use up the attempts; five wrong ones lock.
  Object.assign(process.env, { ADMIN_EMAIL: 'boss@example.com', ADMIN_PASSWORD: 'right-password' });
  const auth = load('src/lib/admin-auth.ts', { './db': { sql }, react: { cache: (f) => f }, 'next/headers': { headers: async () => new Headers(), cookies: async () => ({ set() {}, get() {}, delete() {} }) } });
  for (let i = 0; i < 8; i++) assert.equal(await auth.signIn('boss@example.com', 'right-password'), 'ok', `sign-in ${i + 1}`);
  for (let i = 0; i < 5; i++) assert.equal(await auth.signIn('boss@example.com', 'wrong'), 'wrong');
  assert.equal(await auth.signIn('boss@example.com', 'right-password'), 'locked');
  console.log('Order action checks passed: resend, address correction, payment check, download reset, missing files, delivery problems, refunds, sign-in limit.');
} finally { await db.close(); }
