import crypto from "node:crypto";
import { env, flag, requireEnv } from "./env";
import type { Order } from "./db";

export function checkoutConfiguration() {
  if (!flag("COMMERCE_ENABLED")) throw new Error("Commerce is disabled");
  const dev = process.env.NODE_ENV !== "production" && process.env.ALLOW_DEV_CHECKOUT === "true";
  if (dev) return { dev: true, site: env("NEXT_PUBLIC_SITE_URL") || "http://localhost:3000" };
  if (!flag("COMMERCE_POLICIES_APPROVED")) throw new Error("Commerce policies require signoff");
  for (const name of ["DATABASE_URL", "DOWNLOAD_SECRET", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RESEND_API_KEY", "MAIL_FROM", "NEXT_PUBLIC_SITE_URL", "CRON_SECRET", "LEGAL_ENTITY_NAME", "LEGAL_ENTITY_ADDRESS", "SUPPORT_EMAIL", "AUTH_SECRET"])
    requireEnv(name, "Required before enabling commerce.");
  if (env("AUTH_SECRET")!.length < 32 || env("DOWNLOAD_SECRET")!.length < 32) throw new Error("Commerce requires strong authentication and download secrets");
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(env("SUPPORT_EMAIL")!)) throw new Error("Invalid support email");
  for (const name of ["LEGAL_ENTITY_NAME", "LEGAL_ENTITY_ADDRESS", "SUPPORT_EMAIL"]) {
    if (/placeholder|example\.(com|org|net)|awaiting confirmation|^your\b|\b(tbd|todo)\b/i.test(env(name)!)) throw new Error("Replace legal and support placeholders before enabling commerce");
  }
  const site = new URL(env("NEXT_PUBLIC_SITE_URL")!);
  if (site.protocol !== "https:" || site.username || site.password) throw new Error("Commerce requires an HTTPS site URL");
  return { dev: false, site: site.origin };
}
// For the admin dashboard: every reason checkout is off, by variable name only (never values).
export function checkoutProblems(): string[] {
  const problems: string[] = [];
  // "Not set" means this deployment does not receive the variable at all (wrong environment, project or name);
  // anything else means it arrives but with an unusable value.
  const unset = (name: string) => !process.env[name]?.trim();
  for (const name of ["COMMERCE_ENABLED", "COMMERCE_POLICIES_APPROVED"])
    if (!flag(name)) problems.push(unset(name) ? `${name} is not set in this deployment (it should be true)` : `${name} is set, but not to true`);
  for (const name of ["DATABASE_URL", "DOWNLOAD_SECRET", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RESEND_API_KEY", "MAIL_FROM", "NEXT_PUBLIC_SITE_URL", "CRON_SECRET", "LEGAL_ENTITY_NAME", "LEGAL_ENTITY_ADDRESS", "SUPPORT_EMAIL", "AUTH_SECRET"])
    if (!env(name)) problems.push(unset(name) ? `${name} is not set in this deployment` : `${name} is set, but looks like a placeholder value`);
  for (const name of ["AUTH_SECRET", "DOWNLOAD_SECRET"]) if (env(name) && env(name)!.length < 32) problems.push(`${name} must be at least 32 characters`);
  if (env("SUPPORT_EMAIL") && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(env("SUPPORT_EMAIL")!)) problems.push("SUPPORT_EMAIL is not a valid email");
  for (const name of ["LEGAL_ENTITY_NAME", "LEGAL_ENTITY_ADDRESS", "SUPPORT_EMAIL"])
    if (env(name) && /placeholder|example\.(com|org|net)|awaiting confirmation|^your\b|\b(tbd|todo)\b/i.test(env(name)!)) problems.push(`${name} still looks like a placeholder`);
  if (env("NEXT_PUBLIC_SITE_URL")) {
    try { if (new URL(env("NEXT_PUBLIC_SITE_URL")!).protocol !== "https:") problems.push("NEXT_PUBLIC_SITE_URL must start with https://"); }
    catch { problems.push("NEXT_PUBLIC_SITE_URL is not a valid URL"); }
  }
  return problems;
}
// Not a checkout blocker, but without it paid orders are only confirmed when someone asks Razorpay.
export function paymentWarnings(): string[] {
  return env("RAZORPAY_WEBHOOK_SECRET") ? [] : ["Optional: no Razorpay webhook is set up. Payments still work with the API key: they are confirmed when the customer returns to their order page, when you open this dashboard or Orders, and by a nightly check. A webhook (Razorpay Settings, Webhooks, /api/webhook, events order.paid, payment.captured, payment_link.paid, refund.processed; secret as RAZORPAY_WEBHOOK_SECRET) makes confirmation instant."]
}
// Which deployment ran the check, so admins can tell whether Production received their settings. No secrets.
export function deploymentInfo() {
  const v = (name: string) => process.env[name]?.trim() || null;
  return { environment: v("VERCEL_ENV"), branch: v("VERCEL_GIT_COMMIT_REF"), commit: v("VERCEL_GIT_COMMIT_SHA")?.slice(0, 7) ?? null };
}
export class PaymentLinkCreationRejected extends Error {}
/** Razorpay answered and said no, so no money moved. The message is Razorpay's own reason. */
export class RefundRejected extends Error {}

async function request(endpoint: string, body?: unknown) {
  const key = requireEnv("RAZORPAY_KEY_ID", "Required for payments.");
  const secret = requireEnv("RAZORPAY_KEY_SECRET", "Required for payments.");
  const res = await fetch(`https://api.razorpay.com/v1/${endpoint}`, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", authorization: "Basic " + Buffer.from(`${key}:${secret}`).toString("base64") },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store", signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    if ((endpoint === "payment_links" || endpoint === "orders") && body && res.status === 400) {
      const data = await res.json().catch(() => null);
      if (data?.error?.code === "BAD_REQUEST_ERROR")
        throw new PaymentLinkCreationRejected("Payment link creation was rejected");
    }
    if (body && endpoint.endsWith("/refund") && res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 409) {
      const reason = (await res.json().catch(() => null))?.error?.description;
      throw new RefundRejected(typeof reason === "string" && reason ? reason.slice(0, 200) : `Razorpay refused the refund (${res.status}).`);
    }
    throw new Error(`Razorpay request failed (${res.status})`);
  }
  return res.json();
}
const providerId = (id: string, prefix: string) => {
  if (!new RegExp(`^${prefix}_[A-Za-z0-9]+$`).test(id)) throw new Error("Invalid provider identifier");
  return encodeURIComponent(id);
};
export function verifyWebhook(rawBody: string, signature: string | null) {
  const secret = env("RAZORPAY_WEBHOOK_SECRET");
  if (!secret || !signature || !/^[a-f0-9]{64}$/.test(signature)) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}
export async function createRazorpayOrder(amountPaise: number, receipt: string) {
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) throw new Error("Invalid payment amount");
  return request("orders", { amount: amountPaise, currency: "INR", receipt, notes: { receipt } }) as Promise<{ id: string; amount: number; currency: string }>;
}
/** A Razorpay Order for the checkout popup (Magic Checkout). receipt is our order id: Razorpay sends it back to the coupon URLs. */
export type RazorpayOrder = {
  id: string; amount: number; amount_paid?: number; currency: string; receipt: string; status: string; line_items_total?: number;
  promotions?: { code?: string; type?: string; value?: number; reference_id?: string; description?: string }[];
};
export async function createMagicOrder(opts: {
  orderId: string; amountPaise: number; site: string;
  items: { slug: string; title: string; price: number; image?: string | null }[];
}): Promise<RazorpayOrder> {
  if (!Number.isSafeInteger(opts.amountPaise) || opts.amountPaise <= 0) throw new Error("Invalid payment amount");
  // line_items_total must be the sum of the lines' offer_price; the order total (after offers and GST) is spread across
  // the lines in proportion to their prices, the last line taking the rounding remainder, so the two always agree.
  const prices = opts.items.map((item) => Math.max(0, item.price));
  const weights = prices.some((p) => p > 0) ? prices : prices.map(() => 1);
  const weight = weights.reduce((sum, w) => sum + w, 0);
  let left = opts.amountPaise;
  const lines = opts.items.map((item, i) => {
    const share = i === opts.items.length - 1 ? left : Math.round(opts.amountPaise * weights[i] / weight);
    left -= share;
    const image = item.image ? new URL(item.image, opts.site).href : undefined;
    return { sku: item.slug.slice(0, 40), variant_id: item.slug.slice(0, 40), price: share, offer_price: share, tax_amount: 0, quantity: 1,
      name: item.title.slice(0, 120), description: item.title.slice(0, 250), ...(image?.startsWith("https://") ? { image_url: image } : {}),
      product_url: `${opts.site}/products/${encodeURIComponent(item.slug)}`, weight: 0, dimensions: { length: "0", width: "0", height: "0" } };
  });
  if (lines.some(line => line.offer_price < 0) || left !== 0) throw new Error("Invalid line item split");
  const order = await request("orders", {
    amount: opts.amountPaise, currency: "INR", receipt: opts.orderId, notes: { order_id: opts.orderId },
    line_items_total: opts.amountPaise, line_items: lines,
  }) as RazorpayOrder;
  validateMagicOrder(order, opts.orderId, opts.amountPaise);
  return order;
}
export function validateMagicOrder(order: RazorpayOrder, orderId: string, total: number) {
  providerId(order.id, "order");
  if (order.receipt !== orderId || order.amount !== total || order.currency !== "INR") throw new Error("Razorpay order does not match persisted order");
}
export async function fetchRazorpayOrder(id: string): Promise<RazorpayOrder> {
  return request(`orders/${providerId(id, "order")}`);
}
export async function findRazorpayOrder(orderId: string): Promise<RazorpayOrder | null> {
  const data = await request(`orders?receipt=${encodeURIComponent(orderId)}`);
  if (!data || !Array.isArray(data.items)) throw new Error("Invalid order collection");
  if (data.items.some((o: RazorpayOrder) => !o || o.receipt !== orderId)) throw new Error("Order receipt mismatch");
  if (data.items.length > 1) throw new Error("Multiple Razorpay orders for one order");
  return data.items[0] || null;
}
/** Checkout popup signature: HMAC-SHA256 of "<our stored Razorpay order id>|<payment id>" with the key secret. */
export function verifyCheckoutSignature(razorpayOrderId: string, paymentId: string, signature: unknown) {
  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/.test(signature)) return false;
  const expected = crypto.createHmac("sha256", requireEnv("RAZORPAY_KEY_SECRET", "Required for payments.")).update(`${razorpayOrderId}|${paymentId}`).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
/** Coupon saving Razorpay applied on a Magic Checkout order (paise). Only codes our apply URL approved can be on it. */
export const promotionTotal = (order: RazorpayOrder) =>
  (order.promotions || []).reduce((sum, p) => sum + (Number.isSafeInteger(p.value) && p.value! > 0 ? p.value! : 0), 0);
export type PaymentLink = {
  id: string; short_url: string; reference_id: string; status: string;
  amount: number; amount_paid: number; currency: string; order_id?: string | null;
  payments?: { payment_id?: string; id?: string; status?: string }[];
};
export type Payment = {
  id: string; order_id: string | null; amount: number; currency: string;
  status: string; captured: boolean; amount_refunded: number;
  /** Set when a Magic Checkout coupon was applied: the saving in paise and the promotions on the Razorpay order. */
  promotionSaving?: number; promotions?: RazorpayOrder["promotions"];
};
export async function createPaymentLink(opts: {
  amountPaise: number; orderId: string; name: string; email: string;
  phone: string; description: string; callbackUrl: string;
}): Promise<PaymentLink> {
  if (!Number.isSafeInteger(opts.amountPaise) || opts.amountPaise <= 0) throw new Error("Invalid payment amount");
  const link = await request("payment_links", {
    amount: opts.amountPaise, currency: "INR", accept_partial: false,
    reference_id: opts.orderId, description: opts.description,
    customer: { name: opts.name, email: opts.email, contact: opts.phone },
    notify: { sms: false, email: false }, reminder_enable: false,
    callback_url: opts.callbackUrl, callback_method: "get", notes: { order_id: opts.orderId },
  }) as PaymentLink;
  validateLink(link, opts.orderId, opts.amountPaise);
  return link;
}
export function validateLink(link: PaymentLink, orderId: string, total: number) {
  providerId(link.id, "plink");
  const url = new URL(link.short_url);
  if (link.reference_id !== orderId || link.amount !== total || link.currency !== "INR" ||
      url.protocol !== "https:" || url.hostname !== "rzp.io" || url.username || url.password)
    throw new Error("Payment link does not match persisted order");
}
export async function fetchPaymentLink(id: string): Promise<PaymentLink> {
  return request(`payment_links/${providerId(id, "plink")}`);
}
export async function findPaymentLink(orderId: string): Promise<PaymentLink | null> {
  const data = await request(`payment_links?reference_id=${encodeURIComponent(orderId)}`);
  if (!data || typeof data !== "object") throw new Error("Invalid payment link response");
  const candidates = typeof data.id === "string" ? [data] : data.payment_links;
  if (!Array.isArray(candidates)) throw new Error("Invalid payment link collection");
  if (data.count !== undefined && (!Number.isInteger(data.count) || data.count !== candidates.length))
    throw new Error("Incomplete payment link collection");
  if (candidates.some(link => !link || typeof link !== "object" || link.reference_id !== orderId))
    throw new Error("Payment link reference mismatch");
  if (candidates.length > 1) throw new Error("Multiple payment links for one order");
  return candidates[0] || null;
}
export async function fetchPayment(id: string): Promise<Payment> {
  const payment = await request(`payments/${providerId(id, "pay")}`) as Payment;
  if (payment.id !== id) throw new Error("Payment identifier mismatch");
  return payment;
}
/** Refunds a payment in full. Always the full amount, so a repeated request is refused by Razorpay instead of paying twice. */
export async function refundPayment(payment: Payment, orderId: string): Promise<{ id: string; status: string }> {
  const refund = await request(`payments/${providerId(payment.id, "pay")}/refund`, { amount: payment.amount, speed: "normal", notes: { order_id: orderId } });
  if (refund?.payment_id !== payment.id || refund.amount !== payment.amount) throw new Error("Unexpected refund response");
  if (refund.status === "failed") throw new RefundRejected("Razorpay could not complete this refund.");
  return refund;
}
export async function fetchOrderPayments(id: string): Promise<Payment[]> {
  const data = await request(`orders/${providerId(id, "order")}/payments`);
  if (!Array.isArray(data.items)) throw new Error("Invalid payments response");
  return data.items;
}
export async function verifyPaymentForOrder(order: Order, paymentId: string | null): Promise<Payment> {
  const ref = order.razorpay_link_id || order.razorpay_order_id;
  if (!ref) throw new Error("Order has no provider reference");
  let payment: Payment;
  if (ref.startsWith("plink_")) {
    const link = await fetchPaymentLink(ref);
    if (link.id !== ref || link.reference_id !== order.id || link.amount !== order.total ||
        link.currency !== "INR" || link.status !== "paid" || link.amount_paid !== order.total)
      throw new Error("Payment link is not fully paid for this order");
    const ids = (link.payments || []).map(p => p.payment_id || p.id).filter((id): id is string => !!id);
    const id = paymentId || ids[0];
    if (!id || !ids.includes(id)) throw new Error("Payment is not attached to this link");
    payment = await fetchPayment(id);
  } else {
    if (!paymentId) throw new Error("Payment identifier required");
    payment = await fetchPayment(paymentId);
    if (payment.order_id !== ref) throw new Error("Payment belongs to another order");
    // A Magic Checkout coupon lowers what is charged. Razorpay's own order record says by how much; nothing else is accepted.
    if (payment.amount !== order.total) {
      const provider = await fetchRazorpayOrder(ref);
      validateMagicOrder(provider, order.id, order.total);
      const saving = promotionTotal(provider);
      if (saving <= 0 || saving >= order.total || payment.amount !== order.total - saving) throw new Error("Payment does not match order");
      return checkPayment({ ...payment, amount: order.total }, order, Object.assign(payment, { promotionSaving: saving, promotions: provider.promotions || [] }));
    }
  }
  return checkPayment(payment, order, payment);
}
function checkPayment(payment: Payment, order: Order, result: Payment): Payment {
  if (payment.amount !== order.total || payment.currency !== "INR" ||
      !Number.isSafeInteger(payment.amount_refunded) || payment.amount_refunded < 0 ||
      payment.amount_refunded > payment.amount ||
      (payment.status !== "captured" && payment.status !== "refunded") ||
      payment.captured !== true ||
      (order.razorpay_payment_id && order.razorpay_payment_id !== payment.id))
    throw new Error("Payment does not match order");
  return result;
}
