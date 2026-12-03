import { sql, getBook, type Book } from "./db";
import { cartLines, customerHistory, loadOffers } from "./offer-data";
import { normaliseCode, priceCart, type Offer } from "./offers";

// The two URLs Razorpay Magic Checkout calls (Dashboard > Magic Checkout > Platform Settings > Coupon Settings).
// They only read: they price the order's own cart with the same rules checkout uses, so a code can never give a discount the server would not.
// Razorpay's docs require these URLs to be public and describe no signature, so nothing here reveals more than the codes that fit that one order.

export type Ask = { orderId: string; email: string; code: string };

/** Razorpay sends the GET parameters as a query string or as a JSON body; the POST form is accepted too. */
export async function readAsk(req: Request): Promise<Ask> {
  const url = new URL(req.url);
  let body: Record<string, unknown> = {};
  try { const text = await req.text(); if (text && text.length <= 8192) { const v = JSON.parse(text); if (v && typeof v === "object") body = v; } } catch { /* no body */ }
  const pick = (name: string) => { const v = body[name] ?? url.searchParams.get(name); return typeof v === "string" ? v.trim().slice(0, 254) : ""; };
  return { orderId: pick("order_id"), email: pick("email"), code: pick("code") };
}

async function cartFor(orderId: string) {
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(orderId)) return null;
  const rows = await sql`select items, email from orders where (id = ${orderId} or razorpay_order_id = ${orderId}) and status = 'created'` as { items: { slug: string }[]; email: string | null }[];
  const order = rows[0];
  if (!order || !Array.isArray(order.items) || !order.items.length) return null;
  const books = (await Promise.all(order.items.map((i) => getBook(i.slug)))).filter((b): b is Book => !!b);
  if (books.length !== order.items.length) return null;
  const [offers, lines] = await Promise.all([loadOffers(), cartLines(books)]);
  return { offers, lines, email: order.email };
}

const rupees = (paise: number) => `₹${paise % 100 ? (paise / 100).toFixed(2) : paise / 100}`;
const describe = (o: Offer) => o.kind === "percent" ? `${o.value}% off${o.cap ? ` up to ${rupees(o.cap)}` : ""}` : o.kind === "flat" ? `${rupees(o.value)} off` : o.name;

/** Codes that would actually apply to this order. */
export async function promotionsFor(ask: Ask) {
  const cart = await cartFor(ask.orderId);
  if (!cart) return [];
  const customer = await customerHistory(ask.email || cart.email || "").catch(() => null);
  const now = new Date();
  return cart.offers.filter((o) => o.code).filter((o) => priceCart(cart.lines, cart.offers, { now, code: o.code, customer: customer?.paidOrders === undefined || !(ask.email || cart.email) ? null : customer }).coupon?.ok)
    .map((o) => ({ code: o.code!, summary: o.name, description: describe(o) }));
}

type Applied = { promotion: { reference_id: string; code: string; type: "offer"; value: number; value_type: "fixed_amount"; description: string } } | { failure_code: "INVALID_PROMOTION" | "REQUIREMENT_NOT_MET"; failure_reason: string };

/** The code's own saving, in paise, on top of whatever automatic offers already apply. */
export async function applyFor(ask: Ask): Promise<Applied> {
  const code = normaliseCode(ask.code);
  const cart = code ? await cartFor(ask.orderId) : null;
  if (!cart) return { failure_code: "INVALID_PROMOTION", failure_reason: "This code is not valid for this order." };
  const email = ask.email || cart.email || "";
  const customer = email ? await customerHistory(email).catch(() => null) : null;
  const now = new Date();
  const withCode = priceCart(cart.lines, cart.offers, { now, code, customer });
  if (!withCode.coupon?.ok) return { failure_code: withCode.coupon?.message?.includes("not valid") ? "INVALID_PROMOTION" : "REQUIREMENT_NOT_MET", failure_reason: withCode.coupon?.message ?? "This code is not valid." };
  const without = priceCart(cart.lines, cart.offers, { now, customer });
  const value = Math.max(0, withCode.discount - without.discount);
  if (value <= 0) return { failure_code: "REQUIREMENT_NOT_MET", failure_reason: "This code does not apply to these products." };
  const offer = cart.offers.find((o) => o.code === code);
  return { promotion: { reference_id: offer?.id ?? code, code, type: "offer", value, value_type: "fixed_amount", description: offer?.name ?? code } };
}
