import Link from "next/link";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { rupees } from "@/lib/money";
import { isAdmin } from "@/lib/admin-auth";
import AdminShell from "@/components/AdminShell";
import Chart from "@/components/admin/Chart";
import StatCard from "@/components/admin/StatCard";
import OrderTable from "@/components/admin/OrderTable";
import Notice from "@/components/admin/Notice";
import { listOrders, parseOrderFilter } from "@/lib/admin-orders";
import { deliveryProblems } from "@/lib/delivery-problems";
import { eventLabel } from "@/lib/event-labels";
import { checkoutProblems, deploymentInfo, paymentWarnings } from "@/lib/razorpay";
import { syncPendingPayments } from "@/lib/payment-sync";
import { demoCount } from "@/lib/demo-store";
import { CalendarDays, CircleAlert, CircleCheck, ShoppingBag, Wallet } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false, follow: false } };

type Day = { day: string; revenue: number; paid: number; started: number };
const link = "text-sm font-medium text-brand";

export default async function Admin({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { demo } = await searchParams;
  // Confirm recent payments with Razorpay first, so the numbers below include them.
  await syncPendingPayments().catch(() => null);

  const [dayRows, monthRows, latest, problems, downloadRows, eventRows, countRows, demoBooks] = await Promise.all([
    // The last 14 days in India time. Sales count on the day they were paid, from every order.
    sql`with d as (select generate_series((now() at time zone 'Asia/Kolkata')::date - 13, (now() at time zone 'Asia/Kolkata')::date, interval '1 day')::date as day)
      select d.day::text as day,
        (select coalesce(sum(total),0)::bigint::float8 from orders o where o.status in ('paid','fulfilled') and not o.is_dev and (coalesce(o.paid_at, o.created_at) at time zone 'Asia/Kolkata')::date = d.day) as revenue,
        (select count(*)::int from orders o where o.status in ('paid','fulfilled') and not o.is_dev and (coalesce(o.paid_at, o.created_at) at time zone 'Asia/Kolkata')::date = d.day) as paid,
        (select count(*)::int from orders o where not o.is_dev and (o.created_at at time zone 'Asia/Kolkata')::date = d.day) as started
      from d order by d.day`,
    sql`select coalesce(sum(total) filter (where date_trunc('month', coalesce(paid_at, created_at) at time zone 'Asia/Kolkata') = date_trunc('month', now() at time zone 'Asia/Kolkata')),0)::bigint::float8 as month,
      coalesce(sum(total),0)::bigint::float8 as ever, count(*)::int as orders from orders where status in ('paid','fulfilled') and not is_dev`,
    listOrders(parseOrderFilter({}), 8),
    deliveryProblems(sql, 1),
    sql`select d.book_slug, coalesce(max(b.title), max(d.book_slug)) as title, sum(d.count)::int as total from downloads d left join books b on b.slug = d.book_slug group by d.book_slug having sum(d.count) > 0 order by total desc limit 6`,
    sql`select id, order_id, type, created_at::text from events order by created_at desc, id desc limit 8`,
    sql`select (select count(*)::int from books) as products, (select count(*)::int from events where type = 'download.failed' and created_at > now() - interval '1 day') as failed`,
    demoCount().catch(() => 0),
  ]);
  const days = dayRows as Day[], [sales] = monthRows as { month: number; ever: number; orders: number }[], [counts] = countRows as { products: number; failed: number }[];
  const downloads = downloadRows as { book_slug: string; title: string; total: number }[], events = eventRows as { id: number; order_id: string | null; type: string; created_at: string }[];
  const today = days[days.length - 1], fortnight = days.reduce((a, d) => a + d.revenue, 0);
  const checkoutIssues = checkoutProblems(), warnings = paymentWarnings(), deploy = deploymentInfo();
  const label = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

  return <AdminShell active="overview" title="Dashboard" subtitle={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}
    actions={<Link className="btn btn-primary" href="/admin/products">Products</Link>}>
    {demo === "failed" && <Notice tone="bad">The demo products could not be changed. Try again.</Notice>}

    {checkoutIssues.length > 0 && <section className="am-card mb-4 p-4" style={{ borderColor: "#fecaca", background: "#fef2f2" }} aria-labelledby="checkout-status">
      <h2 id="checkout-status" className="flex items-center gap-2 text-[15px] font-semibold"><CircleAlert size={18} aria-hidden="true" className="shrink-0 text-danger" />Customers cannot buy right now</h2>
      <p className="mt-1 text-ink-soft">{checkoutIssues.length} {checkoutIssues.length === 1 ? "setting is" : "settings are"} missing in Vercel.</p>
      <details className="mt-2"><summary className="cursor-pointer font-medium">What to fix</summary>
        <p className="mt-2 text-ink-soft">In Vercel, open Settings, then Environment Variables (Production), fix these and redeploy:</p>
        <ul className="mt-2 list-disc pl-5 [overflow-wrap:anywhere]">{checkoutIssues.map((issue) => <li key={issue}>{issue}</li>)}</ul></details>
    </section>}
    {(problems.total > 0 || counts.failed > 0) && <section className="am-card mb-4 flex flex-wrap items-center justify-between gap-3 p-4" style={{ borderColor: "#fde68a", background: "#fffbeb" }} aria-label="Needs a look">
      <p>{[problems.total ? `${problems.total} paid ${problems.total === 1 ? "order has" : "orders have"} a delivery problem.` : "", counts.failed ? `${counts.failed} ${counts.failed === 1 ? "download" : "downloads"} failed today.` : ""].filter(Boolean).join(" ")}</p>
      <Link className="btn" href="/admin/platform/delivery">See delivery problems</Link></section>}

    <div className="am-stats mb-4">
      <StatCard icon={<Wallet size={18} aria-hidden="true" />} label="Today" value={rupees(today?.revenue ?? 0)} hint={`${today?.paid ?? 0} paid, ${today?.started ?? 0} started`} />
      <StatCard icon={<CalendarDays size={18} aria-hidden="true" />} label="This month" value={rupees(sales.month)} hint="paid orders" />
      <StatCard icon={<ShoppingBag size={18} aria-hidden="true" />} label="All time" value={rupees(sales.ever)} hint={`${sales.orders} paid ${sales.orders === 1 ? "order" : "orders"}`} />
    </div>

    <section className="am-card mb-4" aria-labelledby="orders-title">
      <div className="am-card-head"><h2 id="orders-title" className="am-card-title">Latest orders</h2><Link href="/admin/orders" className={link}>All orders</Link></div>
      {latest.rows.length ? <OrderTable rows={latest.rows} /> : <p className="p-6 text-ink-soft">No orders yet.</p>}
    </section>

    <section className="am-card mb-4" aria-labelledby="trend-title">
      <div className="am-card-head"><h2 id="trend-title" className="am-card-title">Sales, last 14 days</h2><Link href="/admin/analytics" className={link}>Analytics</Link></div>
      <div className="am-card-body">{fortnight ? <Chart kind="bar" legend={false} ariaLabel="Sales for the last 14 days" height={230} labels={days.map((d) => label(d.day))}
        series={[{ label: "Sales", data: days.map((d) => d.revenue), format: "money", colour: "#1d8a3a" }]} /> : <p className="text-ink-soft">No sales in the last 14 days.</p>}</div>
    </section>

    <div className="am-grid-even">
      <section className="am-card" aria-labelledby="products-title">
        <div className="am-card-head"><h2 id="products-title" className="am-card-title">Most downloaded</h2></div>
        {downloads.length ? <ul className="am-list">{downloads.map((d) => <li key={d.book_slug}><Link href={`/admin/products/${encodeURIComponent(d.book_slug)}`}>{d.title}</Link><span className="tabular-nums text-ink-soft">{d.total}</span></li>)}</ul>
          : <p className="am-card-body text-ink-soft">No downloads yet.</p>}
      </section>
      <section className="am-card" aria-labelledby="activity-title">
        <div className="am-card-head"><h2 id="activity-title" className="am-card-title">Recent activity</h2></div>
        {events.length ? <ul className="am-list">{events.map((e) => <li key={e.id}>{e.order_id ? <Link href={`/admin/orders/${encodeURIComponent(e.order_id)}`}>{eventLabel(e.type)}</Link> : <span>{eventLabel(e.type)}</span>}
          <span className="text-ink-soft">{new Date(e.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span></li>)}</ul>
          : <p className="am-card-body text-ink-soft">Nothing yet.</p>}
      </section>
    </div>

    <details className="am-card mt-4 p-4"><summary className="flex cursor-pointer items-center gap-2 font-medium">{checkoutIssues.length === 0 && <CircleCheck size={16} aria-hidden="true" className="text-[color:var(--success)]" />}Store status{checkoutIssues.length === 0 ? ": checkout is on" : ""}</summary>
      <div className="mt-3 grid gap-3 text-ink-soft">
        {warnings.map((w) => <p key={w}>{w}</p>)}
        <p>Checked by: {deploy.environment ? `${deploy.environment} deployment` : "a local run"}{deploy.branch ? ` · branch ${deploy.branch}` : ""}{deploy.commit ? ` · commit ${deploy.commit}` : ""}</p>
        {(demoBooks > 0 || counts.products === 0) && <form action="/api/admin/demo" method="post" className="flex flex-wrap items-center gap-3"><input type="hidden" name="action" value={demoBooks > 0 ? "remove" : "load"} />
          <span>{demoBooks > 0 ? `${demoBooks} demo products are in the store. They cannot be bought.` : "The store has no products. Demo products let you see how it looks."}</span>
          <button className="btn" type="submit">{demoBooks > 0 ? "Remove demo products" : "Add demo products"}</button></form>}
      </div></details>
  </AdminShell>;
}
