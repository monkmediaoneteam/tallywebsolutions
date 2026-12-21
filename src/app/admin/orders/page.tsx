import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { ORDER_FILTERS, listOrders, parseOrderFilter } from "@/lib/admin-orders";
import AdminShell from "@/components/AdminShell";
import OrderTable from "@/components/admin/OrderTable";
import Pager from "@/components/admin/Pager";
import Notice from "@/components/admin/Notice";
import { syncPendingPayments } from "@/lib/payment-sync";

export const dynamic = "force-dynamic";
export const metadata = { title: "Orders", robots: { index: false, follow: false } };
const PAGE = 25;

export default async function Orders({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  await syncPendingPayments().catch(() => null);
  const params = await searchParams, filter = parseOrderFilter(params);
  const { rows, total, all, counts } = await listOrders(filter, PAGE);
  const query = (next: Partial<typeof filter>) => {
    const f = { ...filter, page: 1, ...next };
    return new URLSearchParams({ ...(f.q && { q: f.q }), ...(f.status && { status: f.status }), ...(f.from && { from: f.from }), ...(f.to && { to: f.to }), ...(f.page > 1 && { page: String(f.page) }) }).toString();
  };
  const href = (next: Partial<typeof filter>) => { const s = query(next); return `/admin/orders${s ? `?${s}` : ""}`; };
  const filtered = !!(filter.q || filter.status || filter.from || filter.to);
  return <AdminShell active="orders" title="Orders" subtitle={`${total} ${total === 1 ? "order" : "orders"}${filtered ? " match" : ""}`}
    actions={<a className="btn" href={`/api/admin/export?${query({})}`}>Export {filtered ? "these" : "all"} as CSV</a>}>
    {typeof params.error === "string" && <Notice tone="bad">{params.error}</Notice>}
    <div className="am-card overflow-hidden">
      <div className="am-toolbar">
        <form className="am-order-filter" role="search">
          {filter.status && <input type="hidden" name="status" value={filter.status} />}
          <label className="wide"><span className="sr-only">Search orders</span><input name="q" type="search" defaultValue={filter.q} placeholder="Name, email, phone or order id" className="field-input" /></label>
          <button className="btn btn-primary" type="submit">Search</button>
          <details className="am-dates" open={!!(filter.from || filter.to)}><summary>Dates</summary><div>
            <label>From<input type="date" name="from" defaultValue={filter.from} className="field-input" /></label>
            <label>To<input type="date" name="to" defaultValue={filter.to} className="field-input" /></label>
            <button className="btn" type="submit">Apply</button></div></details>
          {filtered && <a className="am-clear" href="/admin/orders">Clear filters</a>}
        </form>
        <nav className="am-chips" aria-label="Filter by status">
          {[["", "All"] as const, ...Object.entries(ORDER_FILTERS)].filter(([key]) => !key || counts[key] || filter.status === key).map(([key, label]) =>
            <Link key={key || "all"} href={href({ status: key })} aria-current={filter.status === key ? "page" : undefined}>{label} <span>{key ? counts[key] ?? 0 : all}</span></Link>)}
        </nav>
      </div>
      {rows.length ? <OrderTable rows={rows} /> : <p className="p-8 text-center text-ink-soft">{filtered ? "No orders match. Clear the search to see them all." : "No orders yet."}</p>}
      <Pager page={filter.page} size={PAGE} total={total} href={(page) => href({ page })} />
    </div>
  </AdminShell>;
}
