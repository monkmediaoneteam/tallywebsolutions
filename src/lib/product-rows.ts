// The homepage product rows (Trending, Bestsellers, New arrivals, On offer, Coming soon) and who chooses their products:
// the store's own rule (Automatic) or the admin (Hand-picked, in the order picked). Saved as the site setting "product_rows".
// Trending is always hand-picked: a product's Trending tick box and this list are the same thing.
export const ROWS = [
  { key: "trending", title: "Trending", tagline: "Our picks right now", auto: "" },
  { key: "bestsellers", title: "Bestsellers", tagline: "Most bought this season", auto: "The most bought products in the last 90 days." },
  { key: "new", title: "New arrivals", tagline: "Fresh additions", auto: "The newest products on sale, by launch date." },
  { key: "offers", title: "On offer", tagline: "Lower prices, for a while", auto: "Products with a lower price right now, biggest saving first." },
  { key: "soon", title: "Coming soon", tagline: "Wishlist now, get it first", auto: "Every Coming soon product, earliest launch date first." },
] as const;
export type RowKey = (typeof ROWS)[number]["key"];
export type RowChoice = { mode: "auto" | "picked"; slugs: string[]; title: string; tagline: string };
export type ProductRows = Record<RowKey, RowChoice>;
export const isRowKey = (v: unknown): v is RowKey => ROWS.some((r) => r.key === v);
export const ROW_LIMIT = 48;

/** Any stored value, made safe. Missing rows are Automatic (Trending: picked, order unknown). */
export function parseProductRows(value: unknown): ProductRows {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return Object.fromEntries(ROWS.map(({ key }) => {
    const r = raw[key] && typeof raw[key] === "object" ? raw[key] as Record<string, unknown> : {};
    const slugs = Array.isArray(r.slugs) ? [...new Set(r.slugs.filter((s): s is string => typeof s === "string" && /^[a-z0-9-]{1,101}$/.test(s)))].slice(0, ROW_LIMIT) : [];
    const def = ROWS.find((x) => x.key === key)!, text = (v: unknown, max: number) => typeof v === "string" ? v.trim().slice(0, max) : "";
    return [key, { mode: key === "trending" || r.mode === "picked" ? "picked" : "auto", slugs, title: text(r.title, 60) || def.title,
      tagline: typeof r.tagline === "string" ? text(r.tagline, 120) : def.tagline }];
  })) as ProductRows;
}

/** A row's products: the picked ones in their order (only those the store may show in that row), or the automatic ones. */
export function rowBooks<T extends { slug: string; trending?: boolean }>(key: RowKey, choice: RowChoice, all: T[], automatic: T[], fits: (b: T) => boolean = () => true): T[] {
  if (key === "trending") {
    const at = new Map(choice.slugs.map((s, i) => [s, i]));
    return all.filter((b) => b.trending && fits(b)).sort((a, b) => (at.get(a.slug) ?? 1e9) - (at.get(b.slug) ?? 1e9));
  }
  if (choice.mode === "auto") return automatic;
  const bySlug = new Map(all.map((b) => [b.slug, b]));
  return choice.slugs.flatMap((s) => { const b = bySlug.get(s); return b && fits(b) ? [b] : []; });
}
