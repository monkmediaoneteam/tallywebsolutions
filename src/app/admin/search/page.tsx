import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { ADMIN_SCREENS } from "@/lib/admin-screens";
import { listOrders, parseOrderFilter } from "@/lib/admin-orders";
import { orderState } from "@/lib/payment-sync";
import { rupees } from "@/lib/money";
import AdminShell from "@/components/AdminShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Search", robots: { index: false, follow: false } };
const MAX = 8;

function Group({ title, more, children }: { title: string; more?: string; children: React.ReactNode }) {
  return <section className="am-card mb-4"><div className="am-card-head"><h2 className="am-card-title">{title}</h2>{more && <Link className="text-sm font-medium text-brand" href={more}>See all</Link>}</div>
    <ul className="am-list">{children}</ul></section>;
}

export default async function AdminSearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const raw = (await searchParams).q, q = (Array.isArray(raw) ? raw[0] : raw ?? "").trim().slice(0, 100);
  const needle = q.toLowerCase(), like = `%${needle.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
  const [orders, products, bundles, categories] = q ? await Promise.all([
    listOrders(parseOrderFilter({ q }), MAX),
    sql`select slug, title from books where coalesce(facts->>'_bundle_of', facts->>'_pack_of', '') = '' and (lower(title) like ${like} or slug like ${like}) order by title limit ${MAX + 1}` as unknown as Promise<{ slug: string; title: string }[]>,
    sql`select slug, title from content_collections where lower(title) like ${like} or slug like ${like} order by title limit ${MAX}` as unknown as Promise<{ slug: string; title: string }[]>,
    sql`select slug, name from categories where lower(name) like ${like} order by name limit ${MAX}` as unknown as Promise<{ slug: string; name: string }[]>,
  ]) : [{ rows: [], total: 0 }, [], [], []];
  const screens = q ? ADMIN_SCREENS.filter((s) => `${s.label} ${s.finds}`.toLowerCase().includes(needle)) : [];
  const none = q && !orders.rows.length && !products.length && !bundles.length && !categories.length && !screens.length;
  return <AdminShell active="search" title="Search" subtitle={q ? `Results for “${q}”` : "Orders, customers, products, bundles, categories and settings"}>
    <form className="mb-5 flex gap-2" role="search"><label className="sr-only" htmlFor="page-search">Search</label>
      <input id="page-search" name="q" type="search" defaultValue={q} required className="field-input max-w-lg" placeholder="Order id, email, phone or product name" /><button className="btn btn-primary" type="submit">Search</button></form>
    {none && <p className="text-ink-soft">Nothing matches. Try part of a name, an email address, a phone number or an order id.</p>}
    {screens.length > 0 && <Group title="Screens">{screens.map((s) => <li key={s.key}><Link href={s.href}>{s.label}</Link></li>)}</Group>}
    {orders.rows.length > 0 && <Group title={`Orders (${orders.total})`} more={orders.total > MAX ? `/admin/orders?${new URLSearchParams({ q })}` : undefined}>
      {orders.rows.map((o) => { const st = orderState(o); return <li key={o.id}><Link href={`/admin/orders/${encodeURIComponent(o.id)}`}>{o.name || o.email}</Link>
        <span className="text-ink-soft">{o.name ? `${o.email} · ` : ""}{rupees(o.total)}</span><span className={`am-pill ${st.tone}`}>{st.text}</span></li>; })}</Group>}
    {products.length > 0 && <Group title="Products" more={products.length > MAX ? `/admin/products?${new URLSearchParams({ q })}` : undefined}>
      {products.slice(0, MAX).map((p) => <li key={p.slug}><Link href={`/admin/products/${encodeURIComponent(p.slug)}`}>{p.title}</Link></li>)}</Group>}
    {bundles.length > 0 && <Group title="Bundles">{bundles.map((b) => <li key={b.slug}><Link href={`/admin/platform/collections?edit=${encodeURIComponent(b.slug)}`}>{b.title}</Link></li>)}</Group>}
    {categories.length > 0 && <Group title="Categories">{categories.map((c) => <li key={c.slug}><Link href={`/admin/categories#${c.slug}`}>{c.name}</Link></li>)}</Group>}
  </AdminShell>;
}
