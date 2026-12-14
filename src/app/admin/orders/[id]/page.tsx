import { notFound, redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { getOrder, sql } from "@/lib/db";
import { rupees } from "@/lib/money";
import { formatGstRate } from "@/lib/gst";
import AdminShell from "@/components/AdminShell";
import { orderState } from "@/lib/payment-sync";

export const dynamic = "force-dynamic";
export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const order = await getOrder((await params).id);
  if (!order) notFound();
  const events = await sql`select type, created_at::text from events where order_id=${order.id} order by created_at desc limit 50` as { type: string; created_at: string }[];
  const [mail] = await sql`select state, attempts, last_error, provider_id, sent_at::text, first_attempt_at::text, next_attempt_at::text from email_delivery where order_id=${order.id}` as { state: string; attempts: number; last_error: string | null; provider_id: string | null; sent_at: string | null; first_attempt_at: string | null; next_attempt_at: string | null }[];
  const downloads = await sql`select book_slug, count from downloads where order_id=${order.id}` as { book_slug: string; count: number }[];
  const failedAttempts = events.filter((e) => e.type === "payment.attempt_failed").length;
  const st = orderState({ ...order, has_payment: !!(order.razorpay_order_id || order.razorpay_link_id), attempt_failed: failedAttempts > 0 });
  const when = (t: string | null) => t ? new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "—";
  return <AdminShell active="orders" title={`Order ${order.id.slice(0, 10)}…`} subtitle={`${st.text} · ${order.email}`}>
    <section className="mb-8 rounded-lg border border-line bg-white p-5"><h2 className="mb-3 font-semibold">Items (as purchased)</h2>
      <ul className="grid gap-2 text-sm">{order.items.map((i) => <li key={i.slug} className="flex justify-between gap-4"><span>{i.title}{i.edition ? ` · ${i.edition}` : ""}{typeof i.gst_rate === "number" ? <span className="text-ink-soft"> · GST {formatGstRate(i.gst_rate)}</span> : null}</span>
        <span>{"list_price" in i && typeof i.list_price === "number" && i.list_price > i.price ? <><s className="mr-2 text-ink-soft">{rupees(i.list_price)}</s>{rupees(i.price)}</> : rupees(i.price)}</span></li>)}</ul>
      <p className="mt-4 text-sm">
        Subtotal {rupees(order.subtotal)}
        {order.tax > 0 && Number(order.gst_rate ?? 0) > 0 ? (
          order.gst_mode === "inter"
            ? ` · IGST (${formatGstRate(Number(order.gst_rate))}) ${rupees(order.igst || order.tax)}`
            : ` · CGST (${formatGstRate(Number(order.gst_rate) / 2)}) ${rupees(order.cgst ?? Math.floor(order.tax / 2))} · SGST (${formatGstRate(Number(order.gst_rate) / 2)}) ${rupees(order.sgst ?? order.tax - Math.floor(order.tax / 2))}`
        ) : order.tax > 0 ? (order.gst_mode === "inter" ? ` · IGST ${rupees(order.igst || order.tax)} (rates per item above)` : ` · CGST ${rupees(order.cgst ?? Math.floor(order.tax / 2))} · SGST ${rupees(order.sgst ?? order.tax - Math.floor(order.tax / 2))} (rates per item above)`) : ""}
        {" · "}<strong>Total {rupees(order.total)}</strong>
      </p></section>
    <section className="mb-8 rounded-lg border border-line bg-white p-5"><h2 className="mb-3 font-semibold">Delivery</h2>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div><dt className="text-ink-soft">Payment</dt><dd><span className={`am-pill ${st.tone}`}>{st.text}</span> {st.hint}{failedAttempts > 1 ? ` (${failedAttempts} declined attempts)` : ""}{order.paid_at ? ` · ${when(order.paid_at)}` : ""}{order.razorpay_payment_id ? <span className="font-mono text-xs"> · {order.razorpay_payment_id}</span> : null}</dd></div>
        <div><dt className="text-ink-soft">Download email</dt><dd>{!mail ? (order.status === "fulfilled" ? "Not queued (use Delivery recovery)" : "Sent after payment is confirmed")
          : mail.state === "sent" ? <>Sent {when(mail.sent_at)}{mail.provider_id ? <span className="font-mono text-xs"> · Resend id {mail.provider_id}</span> : null}</>
          : mail.state === "manual" ? <span style={{ color: "var(--danger)" }}>Failed after {mail.attempts} {mail.attempts === 1 ? "try" : "tries"}{mail.last_error ? `: ${mail.last_error}` : ""}. Resend it from Delivery recovery.</span>
          : mail.state === "cancelled" ? "Cancelled (order refunded)"
          : <>Queued · {mail.attempts} {mail.attempts === 1 ? "try" : "tries"} so far{mail.last_error ? ` · last error: ${mail.last_error}` : ""} · next try {when(mail.next_attempt_at)}</>}</dd></div>
        <div className="sm:col-span-2"><dt className="text-ink-soft">Downloads used</dt><dd>{downloads.length ? downloads.map((d) => `${d.book_slug.replace(/-/g, " ")}: ${d.count}`).join(" · ") : "None yet"}</dd></div>
      </dl>
      <p className="mt-3 text-xs text-ink-soft">&quot;Sent&quot; means Resend accepted the email. Search the Resend id in Resend&apos;s Emails log to see whether it reached the inbox.</p></section>
    <section className="rounded-lg border border-line bg-white p-5"><h2 className="mb-3 font-semibold">History</h2>
      <ul className="grid gap-1 text-sm">{events.map((e, n) => <li key={n}>{new Date(e.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · {e.type}</li>)}</ul></section>
  </AdminShell>;
}
