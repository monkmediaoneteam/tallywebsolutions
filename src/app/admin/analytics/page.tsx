import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { rupees as money } from "@/lib/money";
import { getAnalytics, getOutcomes, parseRange, todayIndia, pctChange, deltaTone, PRESET_LINKS, MAX_DAYS, type Tone } from "@/lib/analytics";
import AdminShell from "@/components/AdminShell";
import Chart from "@/components/admin/Chart";
import Sparkline from "@/components/admin/Sparkline";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics", robots: { index: false, follow: false } };

const WORDS = { items: "add-ons", itemsTitle: "Products", editBase: "/admin/products" };

type Query = { range?: string; from?: string; to?: string; compare?: string };
const n = (v: number) => v.toLocaleString("en-IN");
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const TONE: Record<Tone, string> = { good: "text-[#1d6b33]", bad: "text-danger", neutral: "text-ink-mute" };

function Card({ title, action, children, className = "" }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <section className={`min-w-0 rounded-xl border border-line bg-white ${className}`}>
    <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
      <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>{action}
    </div>
    <div className="p-5">{children}</div>
  </section>;
}

function Kpi({ label, value, now, before, spark, goodWhenUp = true, compare }: { label: string; value: string; now: number; before: number | null; spark: number[]; goodWhenUp?: boolean; compare: boolean }) {
  const change = before === null ? undefined : pctChange(now, before);
  const tone = change === undefined ? "neutral" : deltaTone(change, goodWhenUp);
  // A trend line only says something with at least two points of activity.
  const showSpark = spark.filter((v) => v > 0).length >= 2;
  return <div className="min-w-0 rounded-xl border border-line bg-white px-4 py-3 sm:px-5 sm:py-4">
    <p className="text-[13px] text-ink-soft">{label}</p>
    <div className="mt-1 flex flex-wrap items-end justify-between gap-x-3">
      <p className="truncate text-[22px] sm:text-[26px] font-semibold leading-tight tracking-tight tabular-nums">{value}</p>
      {compare && change !== undefined && <span className={`shrink-0 pb-1 text-xs font-medium ${TONE[tone]}`}>
        {change === null ? (now ? "New" : "—") : change === 0 ? "No change" : `${change > 0 ? "▲" : "▼"} ${Math.abs(change)}%`}
        <span className="sr-only"> compared with the previous period</span></span>}
    </div>
    <div className={`mt-2 h-8 ${showSpark ? "" : "max-sm:hidden"}`}>{showSpark ? <Sparkline values={spark} /> : null}</div>
  </div>;
}

// One row of a share list: label, value and a thin bar for its share.
function ShareRow({ label, href, value, share, tone = "var(--brand)" }: { label: string; href?: string; value: string; share: number; tone?: string }) {
  return <li className="grid gap-1.5">
    <div className="flex items-baseline justify-between gap-3 text-sm">
      {href ? <Link href={href} className="truncate hover:underline">{label}</Link> : <span className="truncate">{label}</span>}
      <span className="shrink-0 tabular-nums font-medium">{value}</span>
    </div>
    <div className="h-1.5 rounded-full bg-bg-2"><div className="h-1.5 rounded-full" style={{ width: `${Math.max(2, Math.min(100, share))}%`, background: tone }} /></div>
  </li>;
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="py-6 text-center text-sm text-ink-soft">{children}</p>;

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Query> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const range = parseRange(await searchParams, todayIndia());
  const [a, outcomes] = await Promise.all([getAnalytics(range), getOutcomes(range)]);
  const keep: Record<string, string> = range.preset === "custom" ? { from: range.from, to: range.to } : { range: range.preset };
  const href = (extra: Record<string, string>, compare = range.compare) => `/admin/analytics?${new URLSearchParams({ ...extra, ...(compare ? {} : { compare: "0" }) })}`;
  const s = a.sales.ok ? a.sales.data : null;
  const o = outcomes.ok ? outcomes.data : null;
  const c = s?.current, p = s?.previous ?? null;
  const conversion = c && o ? pct(c.paid, o.started) : 0;
  const prevConversion = p && p.started ? pct(p.paid, p.started) : null;
  const products = a.products.ok ? a.products.data.slice(0, 5) : [];
  const categories = a.categories.ok ? a.categories.data : [];
  const catTotal = categories.reduce((sum, x) => sum + x.revenue, 0);
  const unsold = a.lowSellers.ok ? a.lowSellers.data.total : null;
  const cust = a.customers.ok ? a.customers.data : null;

  const outcomeRows = o ? ([
    ["Paid", o.paid, "#1d8a3a"],
    ["Paid, not delivered", o.notDelivered, "#b3261e"],
    ["Awaiting payment", o.awaiting, "#2b9bb5"],
    ["Abandoned at payment", o.abandoned, "#d98a1c"],
    ["Payment failed", o.failed, "#b3261e"],
    ["Didn't reach payment", o.notReached, "#9a9aa6"],
    ["Refunded", o.refunded, "#7a7a88"],
  ] as const).filter(([, v]) => v > 0) : [];

  const glance: [string, string][] = [];
  if (cust) glance.push(["New customers", n(cust.fresh)], ["Returning customers", n(cust.returning)]);
  if (c) glance.push(["Refunds", c.refundCount ? `${money(c.refunds)} · ${n(c.refundCount)}` : "None"], ["Discounts given", money(c.discount)]);
  if (a.downloads.ok) glance.push(["Downloads", n(a.downloads.data.current)]);
  if (a.offers.ok) glance.push(["Offer redemptions", n(a.offers.data.redemptions.current)]);

  return <AdminShell active="analytics" title="Analytics"
    subtitle={`${dayLabel(range.from)} to ${dayLabel(range.to)} · paid orders only · India time`}
    actions={<a className="btn btn-ghost" href={`/api/admin/export?${new URLSearchParams({ from: range.from, to: range.to })}`}>Export CSV</a>}>

    <div className="mb-5 flex flex-wrap items-center gap-2">
      <nav className="grid w-full grid-cols-3 gap-1 rounded-lg border border-line bg-white p-1 text-center sm:flex sm:w-auto" aria-label="Date range">
        {PRESET_LINKS.map(([v, label]) => <Link key={v} href={href({ range: v })} aria-current={range.preset === v ? "true" : undefined}
          className={`rounded-md px-3 py-1.5 text-sm ${range.preset === v ? "bg-ink text-white" : "text-ink-soft hover:bg-bg-2"}`}>{label}</Link>)}
      </nav>
      <details className="relative">
        <summary className={`cursor-pointer list-none rounded-lg border border-line bg-white px-3 py-2 text-sm ${range.preset === "custom" ? "font-medium" : "text-ink-soft"}`}>
          {range.preset === "custom" ? `${dayLabel(range.from)} – ${dayLabel(range.to)}` : "Custom range"}</summary>
        <form method="get" className="absolute z-10 mt-2 flex flex-wrap items-end gap-2 rounded-xl border border-line bg-white p-3 shadow-lg" aria-label="Custom date range">
          {!range.compare && <input type="hidden" name="compare" value="0" />}
          <label className="text-xs text-ink-soft">From<input type="date" name="from" defaultValue={range.from} max={todayIndia()} required className="field-input mt-1 !min-h-9" /></label>
          <label className="text-xs text-ink-soft">To<input type="date" name="to" defaultValue={range.to} max={todayIndia()} required className="field-input mt-1 !min-h-9" /></label>
          <button className="btn btn-primary !min-h-9" type="submit">Apply</button>
        </form>
      </details>
      <Link href={href(keep, !range.compare)} className="text-sm text-ink-soft hover:text-ink sm:ml-auto" aria-pressed={range.compare}>
        {range.compare ? `Comparing with ${a.previous ? `${dayLabel(a.previous.from)} – ${dayLabel(a.previous.to)}` : "previous period"} · Turn off` : "Compare with previous period"}</Link>
      {range.clamped && <p className="basis-full text-sm text-ink-soft">Ranges are limited to {MAX_DAYS} days, so the start date was moved to {dayLabel(range.from)}.</p>}
    </div>

    <div className="am-kpis mb-5 grid gap-4 grid-cols-2 xl:grid-cols-4" data-testid="kpis">
      <Kpi label="Revenue" value={c ? money(c.revenue) : "—"} now={c?.revenue ?? 0} before={p?.revenue ?? null} spark={s?.daily.map((d) => d.revenue) ?? []} compare={range.compare} />
      <Kpi label="Paid orders" value={c ? n(c.orders) : "—"} now={c?.orders ?? 0} before={p?.orders ?? null} spark={s?.daily.map((d) => d.orders) ?? []} compare={range.compare} />
      <Kpi label="Checkout conversion" value={o ? `${conversion}%` : "—"} now={conversion} before={prevConversion} spark={[]} compare={range.compare} />
      <Kpi label="Average order value" value={c ? money(c.aov) : "—"} now={c?.aov ?? 0} before={p?.aov ?? null} spark={[]} compare={range.compare} />
    </div>

    <div className="mb-5 grid gap-5 xl:grid-cols-3">
      <Card title="Revenue" className="xl:col-span-2" action={<span className="text-xs text-ink-mute">{a.weekly ? "Per week" : "Per day"}</span>}>
        {s && s.current.orders > 0
          ? <Chart kind="bar" legend={false} ariaLabel="Revenue over time" height={260}
              labels={s.buckets.map((b) => (a.weekly ? `${dayLabel(b.day)}–${dayLabel(b.last)}` : dayLabel(b.day)))}
              series={[{ label: "Revenue", data: s.buckets.map((b) => b.revenue), format: "money", colour: "#1d8a3a" }]} />
          : <Empty>No paid orders in this range.</Empty>}
      </Card>

      <Card title="Payment outcomes" action={<Link href="/admin/orders" className="text-xs font-medium" style={{ color: "var(--brand)" }}>Orders</Link>}>
        {o && o.started ? <>
          <div className="grid grid-cols-3 gap-2 text-center">
            {([["Checkouts", o.started], ["Reached payment", o.reached], ["Paid", o.paid + o.notDelivered]] as const).map(([label, v], i) =>
              <div key={label} className="rounded-lg bg-bg-2 px-2 py-3">
                <p className="text-xl font-semibold tabular-nums">{n(v)}</p>
                <p className="mt-0.5 text-[11px] text-ink-soft">{label}{i > 0 ? ` · ${pct(v, o.started)}%` : ""}</p>
              </div>)}
          </div>
          <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-bg-2" aria-hidden="true">
            {outcomeRows.map(([label, v, colour]) => <div key={label} style={{ width: `${(v / o.started) * 100}%`, background: colour }} />)}
          </div>
          <ul className="mt-4 grid gap-2 text-sm">
            {outcomeRows.map(([label, v, colour]) => <li key={label} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: colour }} />{label}</span>
              <span className="tabular-nums text-ink-soft">{n(v)}</span></li>)}
          </ul>
        </> : <Empty>No checkouts started in this range.</Empty>}
      </Card>
    </div>

    <div className="grid gap-5 xl:grid-cols-3">
      <Card title={`Top ${WORDS.items}`} className="xl:col-span-2" action={<Link href={WORDS.editBase} className="text-xs font-medium" style={{ color: "var(--brand)" }}>All {WORDS.items}</Link>}>
        {products.length ? <ul className="grid gap-4">
          {products.map((r) => <ShareRow key={r.slug} label={r.title} href={`${WORDS.editBase}/${encodeURIComponent(r.slug)}`} value={`${money(r.revenue)} · ${n(r.units)} sold`} share={r.share} />)}
        </ul> : <Empty>No sales in this range.</Empty>}
        {categories.length > 1 && catTotal > 0 && <div className="mt-6 border-t border-line pt-5">
          <p className="mb-3 text-xs font-medium text-ink-soft">By category</p>
          <ul className="grid gap-3">{categories.slice(0, 5).map((x) => <ShareRow key={x.slug} label={x.name} value={money(x.revenue)} share={(x.revenue / catTotal) * 100} tone="#2b9bb5" />)}</ul>
        </div>}
        {unsold !== null && unsold > 0 && <p className="mt-5 text-xs text-ink-soft">{n(unsold)} live {WORDS.items} had no sales in this range.</p>}
      </Card>

      <Card title="At a glance">
        <dl className="grid gap-3 text-sm">
          {glance.map(([label, value]) => <div key={label} className="flex items-baseline justify-between gap-3 border-b border-line pb-3 last:border-0 last:pb-0">
            <dt className="text-ink-soft">{label}</dt><dd className="tabular-nums font-medium">{value}</dd></div>)}
        </dl>
        {a.recovery.ok && a.recovery.data.awaiting + a.recovery.data.email + a.recovery.data.payments > 0 &&
          <p className="mt-4 rounded-lg bg-[#fef2f2] px-3 py-2 text-xs text-danger">Needs attention: {a.recovery.data.awaiting} paid not delivered, {a.recovery.data.email} emails waiting. <Link className="underline" href="/admin/platform/delivery">Open</Link></p>}
      </Card>
    </div>
  </AdminShell>;
}
