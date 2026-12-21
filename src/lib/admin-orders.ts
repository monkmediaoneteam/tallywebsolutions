import { sql } from "./db";

export type OrderFilter = { q: string; status: string; from: string; to: string; page: number };
export type AdminOrderRow = { id: string; name: string | null; email: string; total: number; status: string; created_at: string; email_state: string | null; has_payment: boolean; attempt_failed: boolean;
  items: { title: string; price: number; list_price?: number }[] };

/** The filter choices, in the same words the order list shows (orderState in payment-sync). */
export const ORDER_FILTERS: Record<string, string> = {
  fulfilled: "Paid", paid: "Paid, not delivered", awaiting: "Awaiting payment", payment_failed: "Payment failed",
  abandoned: "Abandoned", not_reached: "Didn't reach payment", refunded: "Refunded",
};
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const date = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : "";

export function parseOrderFilter(params: Record<string, string | string[] | undefined>): OrderFilter {
  const page = Number(one(params.page));
  return { q: one(params.q).trim().toLowerCase().slice(0, 120), status: Object.hasOwn(ORDER_FILTERS, one(params.status)) ? one(params.status) : "",
    from: date(one(params.from)), to: date(one(params.to)), page: Number.isSafeInteger(page) && page > 0 ? page : 1 };
}

// "created" alone says nothing, so it is split by what happened, exactly as orderState does.
// Search is a literal substring match on id, email, name, phone or payment id; LIKE wildcards in input are escaped.
async function matching(f: OrderFilter) {
  const like = f.q ? `%${f.q.replace(/[\\%_]/g, (c) => "\\" + c)}%` : null;
  const from = f.from || null, to = f.to || null;
  return await sql`select id, case when status <> 'created' then status
      when exists (select 1 from events v where v.order_id = orders.id and v.type = 'payment.attempt_failed') then 'payment_failed'
      when razorpay_order_id is null and payment_url is null then 'not_reached'
      when created_at > now() - interval '1 hour' then 'awaiting' else 'abandoned' end as state from orders
    where (${like}::text is null or lower(id) like ${like} or lower(email) like ${like} or lower(coalesce(name,'')) like ${like}
        or lower(coalesce(phone,'')) like ${like} or lower(coalesce(razorpay_payment_id,'')) like ${like})
      and (${from}::date is null or created_at >= (${from}::date::timestamp at time zone 'Asia/Kolkata'))
      and (${to}::date is null or created_at < ((${to}::date + 1)::timestamp at time zone 'Asia/Kolkata'))
    order by created_at desc, id` as { id: string; state: string }[];
}

/** Ids of every order the filter matches, for the CSV export. */
export const matchingOrderIds = async (f: OrderFilter) => (await matching(f)).filter((r) => !f.status || r.state === f.status).map((r) => r.id);

export async function listOrders(f: OrderFilter, pageSize = 25) {
  const found = await matching(f);
  const counts: Record<string, number> = {};
  for (const r of found) counts[r.state] = (counts[r.state] ?? 0) + 1;
  const wanted = found.filter((r) => !f.status || r.state === f.status);
  const ids = wanted.slice((f.page - 1) * pageSize, f.page * pageSize).map((r) => r.id);
  const rows = ids.length ? await sql`select id,name,email,total,status,created_at::text,items,
      (select state from email_delivery e where e.order_id = orders.id) as email_state,
      (razorpay_order_id is not null or payment_url is not null) as has_payment,
      exists (select 1 from events v where v.order_id = orders.id and v.type = 'payment.attempt_failed') as attempt_failed
    from orders where id = any(${ids}) order by created_at desc, id` as AdminOrderRow[] : [];
  return { rows, total: wanted.length, all: found.length, counts };
}
