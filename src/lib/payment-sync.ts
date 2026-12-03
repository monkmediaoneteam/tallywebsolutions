import { sql, type Order } from "./db";
import { settleFromRazorpay } from "./settle";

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
  // Never hold the admin page hostage to a slow provider; unfinished checks finish in the background.
  await Promise.race([work, new Promise((r) => setTimeout(r, budgetMs))]);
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
