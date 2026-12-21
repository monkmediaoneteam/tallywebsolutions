import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { rupees } from "@/lib/money";
import AdminShell from "@/components/AdminShell";
import { PhoneList, PhoneRow, shortDay } from "@/components/admin/PhoneList";
import Pager from "@/components/admin/Pager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Customers", robots: { index: false, follow: false } };
const PAGE = 25;
type Row = { email: string; name: string | null; phone: string | null; orders: number; paid: number; spent: number; last: string; total: number };

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; buyers?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { q: rawQ = "", page: rawPage = "1", buyers = "" } = await searchParams;
  const q = String(rawQ).trim().toLowerCase().slice(0, 120), page = Math.max(1, Number.parseInt(String(rawPage), 10) || 1), paidOnly = buyers === "1";
  const like = q ? `%${q.replace(/[\\%_]/g, (c) => "\\" + c)}%` : null;
  // One customer per email address, from their orders; the newest name and phone win.
  const rows = await sql`with c as (
      select lower(email) as email, (array_agg(name order by created_at desc) filter (where coalesce(name,'') <> ''))[1] as name,
        (array_agg(phone order by created_at desc) filter (where coalesce(phone,'') <> ''))[1] as phone, count(*)::int as orders,
        count(*) filter (where status in ('paid','fulfilled'))::int as paid, coalesce(sum(total) filter (where status in ('paid','fulfilled')), 0)::bigint::float8 as spent, max(created_at)::text as last
      from orders where not is_dev group by lower(email))
    select *, count(*) over ()::int as total from c
    where (${like}::text is null or email like ${like} or lower(coalesce(name,'')) like ${like} or coalesce(phone,'') like ${like}) and (not ${paidOnly}::boolean or paid > 0)
    order by last desc limit ${PAGE} offset ${(page - 1) * PAGE}` as Row[];
  const total = rows[0]?.total ?? 0;
  const href = (n: number, only = paidOnly) => `/admin/customers?${new URLSearchParams({ ...(q && { q }), ...(only && { buyers: "1" }), ...(n > 1 && { page: String(n) }) })}`;
  return <AdminShell active="customers" title="Customers" subtitle="Everyone who started an order, newest first">
    <div className="am-card overflow-hidden">
      <div className="am-toolbar">
        <form role="search" className="am-toolbar-search">{paidOnly && <input type="hidden" name="buyers" value="1" />}
          <label className="sr-only" htmlFor="customer-search">Search customers</label>
          <input id="customer-search" type="search" name="q" defaultValue={q} placeholder="Name, email or phone" className="field-input" /><button className="btn" type="submit">Search</button></form>
        <nav className="am-chips" aria-label="Filter">{([[false, "Everyone"], [true, "Paid at least once"]] as const).map(([only, label]) =>
          <Link key={label} href={href(1, only)} aria-current={paidOnly === only ? "page" : undefined}>{label}</Link>)}</nav>
      </div>
      {rows.length ? <><PhoneList label="Customers">{rows.map((c) => { const orders = `/admin/orders?${new URLSearchParams({ q: c.email })}`;
        return <PhoneRow key={c.email} href={orders} title={c.name || c.email} sub={c.name ? c.email : undefined} end={c.spent ? rupees(c.spent) : undefined}
          meta={<span>{c.orders} {c.orders === 1 ? "order" : "orders"}, {c.paid} paid · last {shortDay(c.last)}</span>}
          actions={[{ label: "See orders", icon: "list", href: orders }, { label: "Email", icon: "mail", href: `mailto:${c.email}` }, ...(c.phone ? [{ label: `Call ${c.phone}`, icon: "call", href: `tel:${c.phone}` }] : [])]} />; })}</PhoneList>
        <table className="am-desk"><thead><tr><th>Customer</th><th>Phone</th><th>Orders</th><th>Paid</th><th>Spent</th><th>Last order</th></tr></thead>
        <tbody>{rows.map((c) => <tr key={c.email}>
          <td><Link className="font-medium hover:underline" href={`/admin/orders?${new URLSearchParams({ q: c.email })}`}>{c.name || c.email}</Link>{c.name && <span className="block break-all text-ink-soft">{c.email}</span>}</td>
          <td>{c.phone ? <a className="hover:underline" href={`tel:${c.phone}`}>{c.phone}</a> : "—"}</td>
          <td className="tabular-nums">{c.orders}</td><td className="tabular-nums">{c.paid}</td>
          <td className="tabular-nums">{rupees(c.spent)}</td>
          <td className="whitespace-nowrap">{new Date(c.last).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}</td></tr>)}</tbody></table></>
        : <p className="p-8 text-center text-ink-soft">{q || paidOnly ? "No customers match." : "No customers yet. They appear here after their first order."}</p>}
      <Pager page={page} size={PAGE} total={total} href={href} />
    </div>
  </AdminShell>;
}
