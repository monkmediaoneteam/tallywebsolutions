import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { load } from './test-commerce.mjs';

const db = new PGlite();
await db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
for (const n of readdirSync(new URL('../migrations/', import.meta.url)).filter(n => n.endsWith('.sql')).sort())
  await db.exec(readFileSync(new URL(`../migrations/${n}`, import.meta.url), 'utf8'));
const sql = async (parts, ...v) => (await db.query(parts.reduce((s, p, i) => s + (i ? `$${i}` : '') + p, ''), v)).rows;
const orders = load('src/lib/admin-orders.ts', { './db': { sql } });

for (let i = 0; i < 30; i++)
  await db.query(`insert into orders(id,email,name,items,subtotal,total,status,created_at) values($1,$2,$3,'[]',100,100,$4,$5)`,
    [`order-${i}`, i % 2 ? 'asha@example.com' : 'ravi@example.com', i % 2 ? 'Asha' : 'Ravi', i % 3 ? 'fulfilled' : 'created', `2026-10-${String(1 + (i % 28)).padStart(2, '0')}T10:00:00Z`]);

const f = orders.parseOrderFilter({ q: ' ASHA ', status: 'fulfilled', page: '2' });
assert.deepEqual(f, { q: 'asha', status: 'fulfilled', from: '', to: '', page: 2 });
assert.equal(orders.parseOrderFilter({ status: 'drop table', page: '-4' }).status, '');
assert.equal(orders.parseOrderFilter({ page: 'x' }).page, 1);

const all = await orders.listOrders(orders.parseOrderFilter({}), 10);
assert.equal(all.total, 30);
assert.equal(all.rows.length, 10);
const asha = await orders.listOrders(orders.parseOrderFilter({ q: 'asha', status: 'fulfilled' }), 50);
assert.ok(asha.rows.every(r => r.email === 'asha@example.com' && r.status === 'fulfilled'));
const wildcard = await orders.listOrders(orders.parseOrderFilter({ q: '%' }), 50);
assert.equal(wildcard.total, 0, 'a percent sign is a literal, not a wildcard');
const ranged = await orders.listOrders(orders.parseOrderFilter({ from: '2026-10-05', to: '2026-10-06' }), 50);
assert.ok(ranged.rows.every(r => r.created_at >= '2026-10-05' && r.created_at < '2026-10-07'));
// Filter dates are India dates: an order at 01:00 IST on 10 Nov (19:30 UTC on 9 Nov) belongs to 10 Nov.
await db.query(`insert into orders(id,email,items,subtotal,total,status,created_at) values('ist-early','x@example.com','[]',100,100,'paid','2026-11-09T19:30:00Z')`);
assert.deepEqual((await orders.listOrders(orders.parseOrderFilter({ from: '2026-11-10', to: '2026-11-10' }), 50)).rows.map(r => r.id), ['ist-early']);
assert.equal((await orders.listOrders(orders.parseOrderFilter({ from: '2026-11-09', to: '2026-11-09' }), 50)).total, 0);
// The filter uses the words the list shows: a "created" order is split by what happened to it.
await db.exec('delete from orders');
const add = (id, status, extra = 'null', age = '3 hours') => db.query(`insert into orders(id,email,phone,items,subtotal,total,status,razorpay_order_id,created_at) values($1,'z@example.com','+91 98765','[]',100,100,$2,${extra},now()-interval '${age}')`, [id, status]);
await add('gone', 'created', "'order_1'"); await add('waiting', 'created', "'order_2'", '5 minutes'); await add('never', 'created');
await add('declined', 'created', "'order_3'"); await db.query(`insert into events(order_id,type) values('declined','payment.attempt_failed')`); await add('expired', 'payment_failed');
const ids = async (status) => (await orders.listOrders(orders.parseOrderFilter({ status }), 50)).rows.map(r => r.id).sort();
assert.deepEqual([await ids('abandoned'), await ids('awaiting'), await ids('not_reached'), await ids('payment_failed')], [['gone'], ['waiting'], ['never'], ['declined', 'expired']]);
assert.deepEqual((await orders.listOrders(orders.parseOrderFilter({ status: 'awaiting' }), 50)).counts, { abandoned: 1, awaiting: 1, not_reached: 1, payment_failed: 2 }, 'the chips keep every count while one is chosen');
const { orderState } = load('src/lib/payment-sync.ts', { './db': { sql }, './settle': {}, './fulfil': {} });
for (const [key, label] of Object.entries(orders.ORDER_FILTERS)) for (const r of (await orders.listOrders(orders.parseOrderFilter({ status: key }), 50)).rows) assert.equal(orderState(r).text, label);
assert.deepEqual((await orders.matchingOrderIds(orders.parseOrderFilter({ status: 'payment_failed' }))).sort(), ['declined', 'expired'], 'the export holds what the filter shows');
assert.equal((await orders.listOrders(orders.parseOrderFilter({ q: '98765' }), 50)).total, 5, 'search by phone');
await db.close();
console.log('Admin order checks passed: filters, literal search, date range, pagination.');
