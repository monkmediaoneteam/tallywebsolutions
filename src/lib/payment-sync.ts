import { sql, type Order } from "./db";
import { settleFromRazorpay } from "./settle";
import { retryOrderEmail } from "./fulfil";

// Without a Razorpay webhook, a paid order stays "created" until something asks Razorpay.
// Opening the admin asks for recent unsettled orders, at most once every two minutes per order.
export async function syncPendingPayments(limit = 15, budgetMs = 6000): Promise<{ checked: number; settled: number; failed: number }> {
  const orders = await sql`
    select o.* from orders o
    where o.status in ('created','paid') and not o.is_dev
      and o.created_at > now() - interval '30 days'
      and (o.commerce_checked_at is null or o.commerce_checked_at < now() - interval '2 minutes')
      and (o.razorpay_order_id is not null or o.razorpay_link_id is not null
        or exists (select 1 from payment_attempts p where p.order_id = o.id))
    order by o.created_at desc limit ${limit}
  ` as Order[];
  let settled = 0, failed = 0;
  const work = Promise.all(orders.map(async (order) => {
    try { if (await settleFromRazorpay(order)) settled++; }
    catch (error) { failed++; console.error("[payment-sync]", order.id, error); }
    finally { await sql`update orders set commerce_checked_at = now() where id = ${order.id}`.catch(() => {}); }
  }));
  // Download emails that failed once wait in the queue; without this they went out only with the nightly check.
  const emails = sql`select order_id from email_delivery where state in ('pending','sending') and next_attempt_at <= now()
      and (lease_until is null or lease_until < now()) order by next_attempt_at limit 5`
    .then((due) => Promise.all((due as { order_id: string }[]).map((d) => retryOrderEmail(d.order_id).catch((error) => console.error("[email-retry]", d.order_id, error)))))
    .catch(() => null);
  // Never hold the admin page hostage to a slow provider; unfinished checks finish in the background.
  await Promise.race([Promise.all([work, emails]), new Promise((r) => setTimeout(r, budgetMs))]);
  return { checked: orders.length, settled, failed };
}

export type EmailState = "pending" | "sending" | "sent" | "cancelled" | "manual";
export const emailLabel: Record<string, { text: string; tone: "good" | "bad" | "neutral" }> = {
  sent: { text: "Email sent", tone: "good" },
  pending: { text: "Email queued", tone: "neutral" },
  sending: { text: "Email sending", tone: "neutral" },
  manual: { text: "Email failed", tone: "bad" },
  cancelled: { text: "Email cancelled", tone: "neutral" },
};

/** What an order's state means for the shop owner. "created" alone says nothing, so it is split by what happened. */
export type OrderStateInput = { status: string; created_at: string; has_payment?: boolean | null; attempt_failed?: boolean | null; email_state?: string | null };
export function orderState(o: OrderStateInput): { text: string; tone: "good" | "bad" | "neutral"; hint: string } {
  const ageMin = (Date.now() - new Date(o.created_at).getTime()) / 60000;
  switch (o.status) {
    case "fulfilled": return { text: "Paid", tone: "good", hint: "Payment received; download unlocked." };
    case "paid": return { text: "Paid, not delivered", tone: "bad", hint: "Payment received but the download was not unlocked. Open the order and press Check payment." };
    case "refunded": return { text: "Refunded", tone: "neutral", hint: "Payment refunded; download access removed." };
    case "payment_failed": return { text: "Payment failed", tone: "bad", hint: "The Razorpay payment link expired or was cancelled without a payment." };
  }
  if (o.attempt_failed) return { text: "Payment failed", tone: "bad", hint: "The customer tried to pay but Razorpay declined it (card, UPI or bank). No money was taken." };
  if (!o.has_payment) return { text: "Didn't reach payment", tone: "neutral", hint: "Checkout form was submitted but Razorpay's payment page never opened." };
  if (ageMin < 60) return { text: "Awaiting payment", tone: "neutral", hint: "On Razorpay's payment page; not paid yet." };
  return { text: "Abandoned", tone: "neutral", hint: "Opened Razorpay's payment page but left without paying." };
}
