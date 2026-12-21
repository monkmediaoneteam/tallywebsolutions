import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { isAdmin } from "@/lib/admin-auth";
import { getOrder, sql } from "@/lib/db";
import { rupees } from "@/lib/money";
import { formatGstRate, gstTaxRows } from "@/lib/gst";
import { eventLabel } from "@/lib/event-labels";
import { missingFiles } from "@/lib/order-actions";
import { invoiceNo } from "@/lib/email";
import AdminShell from "@/components/AdminShell";
import Notice from "@/components/admin/Notice";
import OrderActionButton from "@/components/admin/OrderActionButton";
import CopyText from "@/components/admin/CopyText";
import { orderState } from "@/lib/payment-sync";

export const dynamic = "force-dynamic";
export const metadata = { title: "Order", robots: { index: false, follow: false } };
type Mail = { state: string; attempts: number; provider_id: string | null; sent_at: string | null; next_attempt_at: string | null };
const when = (t: string | null) => t ? new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "—";

export default async function OrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string; error?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const [{ id }, { notice, error }] = await Promise.all([params, searchParams]);
  const order = await getOrder(id);
  if (!order) notFound();
  const [events, mails, downloads] = await Promise.all([
    sql`select type, created_at::text from events where order_id=${order.id} order by created_at desc, id desc limit 50` as unknown as Promise<{ type: string; created_at: string }[]>,
    sql`select state, attempts, provider_id, sent_at::text, next_attempt_at::text from email_delivery where order_id=${order.id}` as unknown as Promise<Mail[]>,
    sql`select book_slug, count from downloads where order_id=${order.id}` as unknown as Promise<{ book_slug: string; count: number }[]>,
  ]);
  const mail = mails[0], paid = order.status === "fulfilled";
  const declined = events.filter((e) => e.type === "payment.attempt_failed").length;
  const st = orderState({ ...order, has_payment: !!(order.razorpay_order_id || order.razorpay_link_id), attempt_failed: declined > 0 });
  const missing = paid || order.status === "paid" ? missingFiles(order.items) : [];
  const used = (slug: string) => downloads.find((d) => d.book_slug === slug)?.count ?? 0;
  const mailText = !mail ? (paid ? "Not sent yet" : "Goes out when the order is paid")
    : mail.state === "sent" ? `Sent ${when(mail.sent_at)}` : mail.state === "manual" ? "Failed. The customer has not received it."
    : mail.state === "cancelled" ? "Cancelled, because the order was refunded" : `Waiting to be sent · next try ${when(mail.next_attempt_at)}`;
  const phone = order.phone?.replace(/[^\d+]/g, "") ?? "";

  return <AdminShell active="orders" title={order.name || order.email} subtitle={`Ordered ${when(order.created_at)}`}
    actions={<Link className="btn" href="/admin/orders"><ArrowLeft size={16} aria-hidden="true" />All orders</Link>}>
    {notice && <Notice>{notice}</Notice>}{error && <Notice tone="bad">{error}</Notice>}
    <div className="am-grid">
      <div className="grid min-w-0 gap-4">
        <section className="am-card"><div className="am-card-head"><h2 className="am-card-title">Payment</h2><span className={`am-pill ${st.tone}`}>{st.text}</span></div>
          <div className="am-card-body grid gap-4">
            <p>{st.hint}{declined > 1 ? ` ${declined} attempts were declined.` : ""}{order.paid_at ? ` Paid ${when(order.paid_at)}.` : ""}</p>
            <div className="flex flex-wrap items-center gap-2">
              {order.status !== "refunded" && <OrderActionButton id={order.id} action="check" primary={!paid}>Check payment with Razorpay</OrderActionButton>}
            </div>
            {paid && <p className="text-xs text-ink-soft">To refund, open the payment in Razorpay and refund it there, then press Check payment. The order changes to Refunded and downloads stop.</p>}
          </div></section>

        <section className="am-card"><div className="am-card-head"><h2 className="am-card-title">Items</h2><span className="text-ink-soft">{paid ? `Invoice ${invoiceNo(order)}` : ""}</span></div>
          <div className="am-card-body">
            <ul className="grid gap-3">{order.items.map((i) => <li key={i.slug} className="flex justify-between gap-4">
              <span className="min-w-0"><Link className="font-medium hover:underline" href={i.includes ? `/admin/platform/collections?edit=${encodeURIComponent(i.slug)}` : `/admin/products/${encodeURIComponent(i.slug)}`}>{i.title}</Link>
                <span className="block text-ink-soft">{[i.includes?.length ? `Bundle of ${i.includes.length}` : null, i.edition, typeof i.gst_rate === "number" ? `GST ${formatGstRate(i.gst_rate)}` : null, paid ? `${used(i.slug)} of 10 downloads used` : null].filter(Boolean).join(" · ")}</span></span>
              <span className="whitespace-nowrap tabular-nums">{typeof i.list_price === "number" && i.list_price > i.price && <s className="mr-2 text-ink-soft">{rupees(i.list_price)}</s>}{rupees(i.price)}</span></li>)}</ul>
            <dl className="mt-4 grid gap-1 border-t border-line pt-4 tabular-nums">
              {[["Subtotal", order.subtotal] as const, ...gstTaxRows(order).map((r) => [r.label, r.amount] as const)].map(([label, amount]) =>
                <div key={label} className="flex justify-between gap-4 text-ink-soft"><dt>{label}</dt><dd>{rupees(amount)}</dd></div>)}
              <div className="flex justify-between gap-4 text-base font-semibold"><dt>Total</dt><dd>{rupees(order.total)}</dd></div>
            </dl>
            {(downloads.some((d) => d.count > 0) && paid) && <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <OrderActionButton id={order.id} action="reset-downloads" confirm="Set the download count back to 0, so the customer can download every file again?">Reset downloads</OrderActionButton>
              <span className="text-xs text-ink-soft">Each file can be downloaded 10 times.</span></div>}
            {missing.length > 0 && <div className="mt-4 grid justify-items-start gap-2 rounded-lg bg-[#fef2f2] p-4">
              <p className="text-danger">The customer cannot download: {missing.map((i) => i.title).join(", ")}. No file was recorded when it was bought.</p>
              <OrderActionButton id={order.id} action="restore-files" confirm="Give this order the file each product has now?">Add the current file</OrderActionButton></div>}
          </div></section>

        <section className="am-card"><div className="am-card-head"><h2 className="am-card-title">History</h2></div>
          {events.length ? <ul className="am-list">{events.map((e, n) => <li key={n}><span>{eventLabel(e.type)}</span><span className="text-ink-soft">{when(e.created_at)}</span></li>)}</ul>
            : <p className="am-card-body text-ink-soft">Nothing recorded yet.</p>}</section>
      </div>

      <div className="grid min-w-0 gap-4">
        <section className="am-card"><div className="am-card-head"><h2 className="am-card-title">Customer</h2>
          <Link className="text-sm font-medium text-brand" href={`/admin/orders?${new URLSearchParams({ q: order.email })}`}>Their orders</Link></div>
          <dl className="am-card-body grid gap-3 [overflow-wrap:anywhere]">
            <div><dt className="text-ink-soft">Name</dt><dd>{order.name || "Not given"}</dd></div>
            <div><dt className="text-ink-soft">Email</dt><dd><a className="hover:underline" href={`mailto:${order.email}`}>{order.email}</a></dd></div>
            <div><dt className="text-ink-soft">Phone</dt><dd>{phone ? <a className="hover:underline" href={`tel:${phone}`}>{order.phone}</a> : "Not given"}</dd></div>
            <div><dt className="text-ink-soft">Their order page</dt><dd className="flex items-center justify-between gap-2"><span>Copy the link to send it. They sign in with the email above.</span>
              <CopyText text={`${(process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "")}/order/${encodeURIComponent(order.id)}`} label="order page link" /></dd></div>
          </dl></section>

        <section className="am-card"><div className="am-card-head"><h2 className="am-card-title">Download email</h2></div>
          <div className="am-card-body grid gap-3">
            <p className={mail?.state === "manual" ? "text-danger" : ""}>{mailText}</p>
            {paid && <div className="grid justify-items-start gap-3"><OrderActionButton id={order.id} action="email" primary={!mail || mail.state === "manual"}
              fields={<label className="w-full">Send to<input name="to" type="email" required maxLength={254} defaultValue={order.email} className="field-input mt-1" />
                <span className="mt-1 block text-xs font-normal text-ink-soft">Correct a mistyped address here. It is saved on the order.</span></label>}>{mail?.state === "sent" ? "Send again" : "Send email"}</OrderActionButton></div>}
            {mail?.state === "sent" && <p className="text-xs text-ink-soft">Sent means the email service accepted it. If the customer cannot find it, ask them to check spam.</p>}
          </div></section>

        <section className="am-card"><div className="am-card-head"><h2 className="am-card-title">Reference</h2></div>
          <dl className="am-card-body grid gap-3">
            {([["Order id", order.id], ["Razorpay payment", order.razorpay_payment_id], ["Razorpay order", order.razorpay_order_id], ["Email id", mail?.provider_id]] as const).filter(([, v]) => v).map(([label, v]) =>
              <div key={label}><dt className="text-ink-soft">{label}</dt><dd className="flex items-center justify-between gap-2"><span className="min-w-0 break-all">{v}</span><CopyText text={v!} label={label} /></dd></div>)}
          </dl></section>
      </div>
    </div>
  </AdminShell>;
}
