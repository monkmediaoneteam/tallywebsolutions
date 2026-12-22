import { sql, type Book } from "./db";
import { currentPrice } from "./money";
import type { CartLine, Customer, Offer } from "./offers";

// Before the admin turns offers on, these tables do not exist: everything sells at normal prices.
const missing = (error: unknown) => /relation "(?:offers|offer_redemptions|content_collections)" does not exist/.test(String((error as Error)?.message ?? error));

// An earlier "Create starter packs" saved this 5%-off offer on every product in a pack. A bundle's 5% belongs to the bundle only, never to the
// single products, so this one is ignored wherever it still exists (it can be archived in Admin > Offers).
export const LEFTOVER_PACK_OFFER = "starter-packs-5-percent";

export const EXCLUSIVE_COUPON_CODE = "XMAS15";

export const XMAS15_OFFER: Offer = {
  id: "xmas15",
  name: "Christmas Special Offer",
  kind: "percent",
  scope: "order",
  targets: [],
  value: 15,
  cap: null,
  buy_qty: null,
  get_qty: null,
  get_percent: null,
  bundle_qty: null,
  bundle_price: null,
  min_items: 0,
  min_subtotal: 0,
  code: EXCLUSIVE_COUPON_CODE,
  combinable: false,
  first_order_only: false,
  usage_limit: null,
  per_customer_limit: null,
  priority: 0,
  starts_at: null,
  ends_at: null,
  status: "active",
  uses: 0,
  created_at: "2026-01-01T00:00:00.000Z",
};

/** Active offers that have not ended, with their paid redemption count. Only XMAS15 is valid as a coupon code. */
export async function loadOffers(): Promise<Offer[]> {
  let dbOffers: Offer[] = [];
  try {
    dbOffers = await sql`select o.id,o.name,o.kind,o.scope,o.targets,o.value,o.cap,o.buy_qty,o.get_qty,o.get_percent,o.bundle_qty,o.bundle_price,
        o.min_items,o.min_subtotal,o.code,o.combinable,o.first_order_only,o.usage_limit,o.per_customer_limit,o.priority,o.status,
        to_json(o.starts_at)#>>'{}' as starts_at, to_json(o.ends_at)#>>'{}' as ends_at, to_json(o.created_at)#>>'{}' as created_at,
        (select count(*)::int from offer_redemptions r where r.offer_id = o.id) as uses
      from offers o where o.status = 'active' and (o.ends_at is null or o.ends_at > now())
        and o.id <> ${LEFTOVER_PACK_OFFER}` as Offer[];
  } catch (error) { if (!missing(error)) throw error; }
  return [...dbOffers.filter((o) => !o.code), XMAS15_OFFER];
}

export type CartLineContext = { categories: { slug: string; parent_slug: string | null }[]; collections: { slug: string; book_slugs: string[] }[] };

/** The category tree and published collections that cart lines are matched against. Needs no books, so callers can load it alongside them. */
export async function cartLineContext(): Promise<CartLineContext> {
  const [categories, collections] = await Promise.all([
    (async () => await sql`select slug, parent_slug from categories` as { slug: string; parent_slug: string | null }[])(),
    (async () => {
      try { return await sql`select slug, book_slugs from content_collections where status = 'published'` as { slug: string; book_slugs: string[] }[]; }
      catch (error) { if (missing(error)) return []; throw error; }
    })(),
  ]);
  return { categories, collections };
}

/** Each book's price today plus what offers can target: its subject with ancestors, and published collections. */
export async function cartLines(books: Book[], now: Date = new Date(), context?: CartLineContext | Promise<CartLineContext>): Promise<CartLine[]> {
  const { categories, collections } = await (context ?? cartLineContext());
  const parent = new Map(categories.map((c) => [c.slug, c.parent_slug]));
  const family = (slug: string | null | undefined) => {
    const out: string[] = [];
    for (let s = slug ?? null; s && !out.includes(s); s = parent.get(s) ?? null) out.push(s);
    return out;
  };
  return books.map((b) => {
    const p = currentPrice(b, now);
    return { slug: b.slug, price: p.price, regular: p.regular, categories: family(b.category_slug),
      collections: collections.filter((c) => Array.isArray(c.book_slugs) && c.book_slugs.includes(b.slug)).map((c) => c.slug) };
  });
}

/** Paid orders and offer uses for an email; drives first-order and per-customer limits. */
export async function customerHistory(email: string): Promise<Customer> {
  // Both counts at once: each query is a network round trip to the database.
  const [[orders], uses] = await Promise.all([
    sql`select count(*)::int as n from orders where lower(email) = lower(${email}) and status in ('paid','fulfilled')` as unknown as Promise<{ n: number }[]>,
    (async (): Promise<Record<string, number>> => {
      try {
        const rows = await sql`select offer_id, count(*)::int as n from offer_redemptions where lower(email) = lower(${email}) group by offer_id` as { offer_id: string; n: number }[];
        return Object.fromEntries(rows.map((r) => [r.offer_id, r.n]));
      } catch (error) { if (!missing(error)) throw error; return {}; }
    })(),
  ]);
  return { paidOrders: orders?.n ?? 0, uses };
}
