import crypto from "node:crypto";
import { sql, getOrder, logEvent, type Order, type OrderItem } from "./db";
import { confirmationPayload, sendEmail } from "./email";
import { env } from "./env";
import { revokeOrder } from "./fulfil";
import { rupees } from "./money";
import { RefundRejected, refundPayment, verifyPaymentForOrder, type Payment } from "./razorpay";
import { RecoveryError, recoverDelivery } from "./recovery";

/** What the admin can do to one order. Every message in an OrderActionError is written for the admin. */
export class OrderActionError extends Error {}
export const ORDER_ACTIONS = ["check", "email", "reset-downloads", "restore-files", "refund"] as const;
export type OrderAction = (typeof ORDER_ACTIONS)[number];

const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

/** Items bought before files were recorded on the order. A bundle checks its own files when it is downloaded. */
export const missingFiles = (items: OrderItem[]) => items.filter((i) => !i.includes?.length && (!i.file_url || !i.file_sha256));

async function checkPayment(order: Order): Promise<string> {
  const before = order.status;
  try { await recoverDelivery(order.id, "reconcile", "Payment checked from the order page"); }
  catch (error) {
    if (error instanceof RecoveryError) throw new OrderActionError("This order is refunded, so there is nothing to check.");
    console.error("[order check]", order.id, error);
    throw new OrderActionError("Razorpay could not confirm this order just now. Nothing was changed. Try again in a few minutes.");
  }
  const after = (await getOrder(order.id))?.status ?? before;
  if (after === before) return after === "fulfilled" ? "Checked with Razorpay: the payment is in place." : "Checked with Razorpay: no payment has been received for this order.";
  return after === "fulfilled" ? "Payment found. The order is now paid and the download is unlocked."
    : after === "refunded" ? "Razorpay shows this payment as refunded. Download access was removed." : "Checked with Razorpay. The status is updated.";
}

// Sends the download email again, now. The automatic retries reuse one idempotency key, so Resend would silently drop
// a second copy; a send the admin asks for has a key of its own.
async function resendEmail(order: Order, to: string): Promise<string> {
  if (order.status !== "fulfilled") throw new OrderActionError("The download email goes out once the order is paid.");
  const address = to.trim() || order.email;
  if (address.length > 254 || !EMAIL.test(address)) throw new OrderActionError("Enter a valid email address.");
  const claim = crypto.randomUUID();
  const payload = JSON.stringify(confirmationPayload({ ...order, email: address }, env("NEXT_PUBLIC_SITE_URL") || ""));
  const rows = await sql`
    insert into email_delivery (order_id, payload, state, attempts, first_attempt_at, next_attempt_at, lease_until, claim_id)
    select id, ${payload}::jsonb, 'sending', 1, now(), now(), now() + interval '2 minutes', ${claim} from orders
      where id = ${order.id} and status = 'fulfilled' and not is_dev
    on conflict (order_id) do update set payload = excluded.payload, state = 'sending', attempts = 1, last_error = null,
      first_attempt_at = now(), next_attempt_at = now(), lease_until = excluded.lease_until, claim_id = excluded.claim_id
      where (email_delivery.lease_until is null or email_delivery.lease_until < now())
        and (email_delivery.sent_at is null or email_delivery.sent_at < now() - interval '30 seconds')
    returning order_id` as { order_id: string }[];
  if (!rows.length) throw new OrderActionError("This email was sent a moment ago. Wait a minute before sending it again.");
  if (address !== order.email) {
    await sql`update orders set email = ${address} where id = ${order.id}`;
    await logEvent(order.id, "admin.order.email_changed", { from: order.email, to: address });
  }
  try {
    const providerId = await sendEmail(JSON.parse(payload), `order-resend/${order.id}/${claim}`);
    await sql`update email_delivery set state = 'sent', provider_id = ${providerId}, sent_at = now(), lease_until = null, claim_id = null
      where order_id = ${order.id} and claim_id = ${claim}`;
    await logEvent(order.id, "admin.order.email_resent", { to: address });
    return `Download email sent to ${address}.`;
  } catch (error) {
    // "manual" shows as Email failed, so the admin sees it and can press the button again.
    await sql`update email_delivery set state = 'manual', last_error = 'Email delivery failed', lease_until = null, claim_id = null
      where order_id = ${order.id} and claim_id = ${claim}`;
    console.error("[order email]", order.id, error);
    throw new OrderActionError("The email could not be sent. Check the email service (Resend) settings, then try again.");
  }
}

async function resetDownloads(order: Order): Promise<string> {
  if (order.status !== "paid" && order.status !== "fulfilled") throw new OrderActionError("Only a paid order has downloads to reset.");
  await sql`update downloads set count = 0 where order_id = ${order.id} and revoked_at is null`;
  await logEvent(order.id, "admin.order.downloads_reset", {});
  return "Downloads reset. The customer can download every file again.";
}

async function restoreFiles(order: Order): Promise<string> {
  const missing = missingFiles(order.items);
  if (!missing.length) throw new OrderActionError("Every file on this order is already in place.");
  for (const item of missing) {
    try { await recoverDelivery(order.id, "snapshot", "Missing file added from the order page", item.slug); }
    catch (error) {
      if (!(error instanceof RecoveryError)) throw error;
      throw new OrderActionError(`"${item.title}" has no file to give. Add its file on the product page and set it to On sale, then try again.`);
    }
  }
  return "Files added. The customer can download them from their order page.";
}

/** A paid order with a real Razorpay payment can be refunded; preview and unpaid orders cannot. */
export const canRefund = (order: Order & { is_dev?: boolean }) => (order.status === "paid" || order.status === "fulfilled") && !order.is_dev
  && !!(order.razorpay_link_id || order.razorpay_order_id) && !order.razorpay_order_id?.startsWith("nopay_");

// Gives the whole payment back through Razorpay, then stops the downloads. `seen` is the amount the admin confirmed.
async function refundOrder(order: Order, seen: string, reason: string): Promise<string> {
  if (order.status === "refunded") throw new OrderActionError("This order is already refunded.");
  if (!canRefund(order)) throw new OrderActionError("Only an order paid through Razorpay can be refunded.");
  const ask = () => verifyPaymentForOrder(order, order.razorpay_payment_id || null);
  let payment: Payment;
  try { payment = await ask(); }
  catch (error) {
    console.error("[order refund] lookup", order.id, error);
    throw new OrderActionError("Razorpay could not confirm this payment, so nothing was refunded. Try again in a few minutes.");
  }
  if (payment.amount_refunded > 0) {
    await revokeOrder(order.id, payment.id);
    return payment.amount_refunded < payment.amount ? `Razorpay already shows ${rupees(payment.amount_refunded)} refunded on this payment. The order is now marked Refunded; no more money was sent.`
      : "Razorpay already shows this payment as refunded. The order is now marked Refunded; no more money was sent.";
  }
  if (seen !== String(payment.amount)) throw new OrderActionError(`The payment is ${rupees(payment.amount)}, not the amount you confirmed. Nothing was refunded. Reload the page and try again.`);
  let refundId: string | null = null;
  try { refundId = (await refundPayment(payment, order.id)).id; }
  catch (error) {
    if (error instanceof RefundRejected) throw new OrderActionError(`Nothing was refunded. Razorpay said: ${error.message}`);
    // No clear answer (a timeout, say): the payment itself tells whether the money went back.
    console.error("[order refund]", order.id, error);
    const after = await ask().catch(() => null);
    if (!after?.amount_refunded) throw new OrderActionError("Razorpay did not answer clearly. The refund may still have gone through: press Check payment with Razorpay before trying again.");
  }
  await revokeOrder(order.id, payment.id);
  await logEvent(order.id, "admin.order.refunded", { refund_id: refundId, payment_id: payment.id, amount: payment.amount, reason: reason.trim().slice(0, 300) || null });
  return `${rupees(payment.amount)} refunded through Razorpay. Downloads for this order have stopped.`;
}

export async function runOrderAction(id: string, action: string, input: { to?: string; amount?: string; reason?: string } = {}): Promise<string> {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) throw new OrderActionError("That order was not found.");
  const order = await getOrder(id);
  if (!order) throw new OrderActionError("That order was not found.");
  switch (action as OrderAction) {
    case "check": return checkPayment(order);
    case "email": return resendEmail(order, input.to ?? "");
    case "reset-downloads": return resetDownloads(order);
    case "refund": return refundOrder(order, input.amount ?? "", input.reason ?? "");
    case "restore-files": return restoreFiles(order);
    default: throw new OrderActionError("Unknown action.");
  }
}
