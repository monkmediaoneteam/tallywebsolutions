// T1/T3: render the actual async analytics page with real SQL against an isolated DB.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createIsolatedDatabase } from './isolated-db.mjs';

const require = createRequire(import.meta.url);
function load(path, mocks = {}) {
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(id => mocks[id] ?? require(id), module, module.exports);
  return module.exports;
}
const { db } = await createIsolatedDatabase();
let queries = 0, charts = [];
const sql = { query: async (text, params) => { queries++; return (await db.query(text, params)).rows; } };
const analytics = load('../src/lib/analytics.ts', { './db': { sql } });
const money = load('../src/lib/money.ts');
const component = fn => ({ __esModule: true, default: fn });
const Sparkline = load('../src/components/admin/Sparkline.tsx');
const Page = load('../src/app/admin/analytics/page.tsx', {
  'next/link': component(({ children, href, ...props }) => React.createElement('a', { href, ...props }, children)),
  'next/navigation': { redirect: () => { throw new Error('Unexpected auth redirect'); } },
  '@/lib/admin-auth': { isAdmin: async () => true },
  '@/lib/analytics': analytics, '@/lib/money': money,
  '@/components/AdminShell': component(({ children, title, actions }) => React.createElement('main', null, React.createElement('h1', null, title), actions, children)),
  '@/components/admin/Chart': component(props => { charts.push(props); return React.createElement('canvas', { 'aria-label': props.ariaLabel }); }),
  '@/components/admin/Sparkline': Sparkline,
}).default;
async function render(query = {}) {
  queries = 0; charts = [];
  const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve(query) }));
  assert.equal(queries, 13, 'each page render runs a fixed number of queries, however many orders there are');
  assert.doesNotMatch(html, /We could not load this page|do not pay again/i);
  for (const label of ['Revenue', 'Paid orders', 'Checkout conversion', 'Average order value']) assert.ok(kpi(html, label), label);
  return html;
}
// The text of one number card.
const kpi = (html, label) => html.split('data-testid="kpis"')[1].match(new RegExp(`>${label}</p>.*?tabular-nums">([^<]*)<`))?.[1];
try {
  const empty = await render();
  assert.match(empty, /No paid orders in this range/); assert.match(empty, /No checkouts started in this range/); assert.match(empty, /No sales in this range/);
  assert.equal(charts.length, 0, 'no empty chart is drawn');
  await db.query('insert into books(slug,title,price_inr) values($1,$2,$3)', ['only-product', 'Only product', 12345]);
  const today = analytics.todayIndia();
  const items = JSON.stringify([{ slug: 'only-product', title: 'Only product', price: 12345, discount: 200 }]);
  await db.query(`insert into orders(id,email,items,subtotal,total,status,created_at,paid_at) values('one-paid','real@example.in',$1::jsonb,12345,12345,'fulfilled',now(),now())`, [items]);
  await db.query(`insert into orders(id,email,items,subtotal,total,status,created_at) values('left','real@example.in',$1::jsonb,12345,12345,'created',now())`, [items]);
  const populated = await render({ from: today, to: today });
  assert.equal(kpi(populated, 'Revenue'), '₹123.45', 'only the paid order counts as revenue');
  assert.equal(kpi(populated, 'Paid orders'), '1');
  assert.equal(kpi(populated, 'Checkout conversion'), '50%');
  assert.match(populated, /Only product/); assert.match(populated, /Discounts given<\/dt><dd[^>]*>₹2</);
  assert.match(populated, /Comparing with/);
  const chart = charts.find(c => c.ariaLabel === 'Revenue over time');
  assert.deepEqual([chart.kind, chart.series.map(x => x.label), chart.series[0].data], ['bar', ['Revenue'], [12345]]);
  assert.match(await render({ from: today, to: today, compare: '0' }), /Compare with previous period/);
  await render({ from: '2026-99-99', to: today });
  // An older database without some tables still shows the rest.
  await db.exec('drop table downloads; drop table offer_redemptions; alter table books drop column category_slug cascade;');
  assert.equal(kpi(await render({ from: today, to: today }), 'Revenue'), '₹123.45');
  console.log('Analytics page render checks passed: empty store, revenue, conversion, chart, comparison, malformed dates and missing tables.');
} finally { await db.close(); }
