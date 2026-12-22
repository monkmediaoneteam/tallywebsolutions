import { normaliseFileType } from "@/lib/file-types";
import type { PublicBook } from "@/components/book-data";
import { parseProductRows, rowBooks } from "./product-rows";

export type ListKey = "trending" | "bestsellers" | "new" | "offers" | "soon";
export type ListingParams = { q: string; category: string; author: string; language: string; format: string;
  price: "" | "0-199" | "0-499" | "200-499" | "500-999" | "1000+"; offer: boolean; list: "" | ListKey; sort: "" | "newest" | "popularity" | "price-asc" | "price-desc" | "title"; page: number };
export type Facet = { key: "category" | "author" | "language" | "format" | "price" | "offer"; title: string; options: { value: string; label: string; count: number; active: boolean }[] };
type Query = Record<string, string | string[] | undefined>;
const one = (v: Query[string]) => (Array.isArray(v) ? v[0] : v) ?? "";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BANDS = { "0-199": [0, 20000], "0-499": [0, 50000], "200-499": [20000, 50000], "500-999": [50000, 100000], "1000+": [100000, Infinity] } as const;
const FACET_BANDS: (keyof typeof BANDS)[] = ["0-199", "200-499", "500-999", "1000+"];
const SORTS = ["", "newest", "popularity", "price-asc", "price-desc", "title"] as const;
const KEYS = ["q", "category", "author", "language", "format", "price", "offer", "list", "sort", "page"] as const;
// The homepage rows that have their own page. The menu, quick links and older links use ?sort=new, ?sort=popular and ?sort=soon for them.
export const LIST_TITLES: Record<ListKey, string> = { trending: "Trending", bestsellers: "Bestsellers", new: "New arrivals", offers: "On offer", soon: "Coming soon" };
const LIST_LINKS: Record<string, ListKey> = { new: "new", popular: "bestsellers", soon: "soon" };
const NEW_LIMIT = 24;

export function parseListing(query: Query): ListingParams {
  const text = (v: string, max = 80) => v.trim().slice(0, max);
  const page = Number(one(query.page));
  return { q: text(one(query.q), 120).toLowerCase(), category: SLUG.test(one(query.category)) ? one(query.category) : "",
    author: text(one(query.author), 120), language: text(one(query.language), 60), format: normaliseFileType(one(query.format)) ? one(query.format).toUpperCase() : "",
    price: one(query.price) in BANDS ? one(query.price) as ListingParams["price"] : "", offer: one(query.offer) === "1",
    list: Object.hasOwn(LIST_TITLES, one(query.list)) ? one(query.list) as ListKey : Object.hasOwn(LIST_LINKS, one(query.sort)) ? LIST_LINKS[one(query.sort)] : "",
    sort: (SORTS as readonly string[]).includes(one(query.sort)) ? one(query.sort) as ListingParams["sort"] : "",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1 };
}

/** A lower price or a code that can be used today, so nothing still Coming soon. */
const onOffer = (b: PublicBook) => !b.comingSoon && (b.onSale || (b.offers?.length ?? 0) > 0);

/** Products that are out, newest launch date first. */
export const newestFirst = (books: PublicBook[]) => books.filter((b) => !b.comingSoon)
  .sort((a, b) => String(b.release_date ?? "").localeCompare(String(a.release_date ?? "")) || (b.year ?? 0) - (a.year ?? 0));

/** Only the products that belong on a row's own page, in the row's order: bought recently, the newest, or not on sale yet. */
export function listBooks(books: PublicBook[], list: ListingParams["list"], popularity: string[] = [], rowChoices?: unknown): PublicBook[] {
  if (!list) return books;
  const choice = parseProductRows(rowChoices)[list];
  if (list === "trending") return rowBooks(list, choice, books, []);
  if (list === "soon") return rowBooks(list, choice, books, books.filter((b) => b.comingSoon), (b) => b.comingSoon);
  if (list === "offers") return rowBooks(list, choice, books, books.filter((b) => b.onSale && b.saleable).sort((a, b) => b.saving - a.saving), (b) => b.onSale && b.saleable);
  if (list === "new") return rowBooks(list, choice, books, newestFirst(books).slice(0, NEW_LIMIT), (b) => !b.comingSoon);
  const bySlug = new Map(books.map((b) => [b.slug, b]));
  return rowBooks(list, choice, books, popularity.flatMap((s) => bySlug.get(s) ?? []), (b) => !b.comingSoon);
}

type Opts = { categoryFamily?: string[]; popularity?: string[] };
const tests = (p: ListingParams, o: Opts) => ({
  q: (b: PublicBook) => !p.q || [b.title, b.subtitle, b.authorship, b.description, b.isbn].some((v) => v?.toLowerCase().includes(p.q)),
  category: (b: PublicBook) => (!o.categoryFamily || o.categoryFamily.includes(b.category_slug ?? "")) && (!p.category || b.category_slug === p.category),
  author: (b: PublicBook) => !p.author || b.author_slug === p.author,
  language: (b: PublicBook) => !p.language || b.language === p.language,
  format: (b: PublicBook) => !p.format || b.file_format === p.format,
  price: (b: PublicBook) => !p.price || (b.price >= BANDS[p.price][0] && b.price < BANDS[p.price][1]),
  offer: (b: PublicBook) => !p.offer || onOffer(b),
});
const matching = (books: PublicBook[], p: ListingParams, o: Opts, except?: keyof ReturnType<typeof tests>) =>
  books.filter((b) => Object.entries(tests(p, o)).every(([k, t]) => k === except || t(b)));

export function filterBooks(books: PublicBook[], p: ListingParams, o: Opts = {}) {
  const out = matching(books, p, o);
  const rank = new Map((o.popularity ?? []).map((s, i) => [s, i]));
  const sorters: Record<string, (a: PublicBook, b: PublicBook) => number> = {
    "price-asc": (a, b) => a.price - b.price, "price-desc": (a, b) => b.price - a.price, title: (a, b) => a.title.localeCompare(b.title),
    newest: (a, b) => String(b.release_date ?? "").localeCompare(String(a.release_date ?? "")),
    popularity: (a, b) => (rank.get(a.slug) ?? 1e9) - (rank.get(b.slug) ?? 1e9),
  };
  return p.sort ? [...out].sort(sorters[p.sort]) : out;
}

export function facets(books: PublicBook[], p: ListingParams, categories: { slug: string; name: string }[], o: Opts = {}): Facet[] {
  const count = (key: Facet["key"], value: (b: PublicBook) => string | null | undefined, label: (v: string, b: PublicBook) => string, active: string) => {
    const map = new Map<string, { label: string; count: number }>();
    for (const b of matching(books, p, o, key as keyof ReturnType<typeof tests>)) {
      const v = value(b);
      if (v) map.set(v, { label: label(v, b), count: (map.get(v)?.count ?? 0) + 1 });
    }
    return [...map].sort((a, b) => a[1].label.localeCompare(b[1].label)).map(([v, x]) => ({ value: v, label: x.label, count: x.count, active: v === active }));
  };
  const name = new Map(categories.map((c) => [c.slug, c.name]));
  const priceOptions = FACET_BANDS.map((band) => ({ value: band,
    label: band === "1000+" ? "₹1,000 and above" : `₹${band.replace("-", " to ₹")}`,
    count: matching(books, p, o, "price").filter((b) => b.price >= BANDS[band][0] && b.price < BANDS[band][1]).length, active: p.price === band })).filter((x) => x.count);
  const offers = matching(books, p, o, "offer").filter(onOffer).length;
  return ([
    { key: "category", title: "Category", options: count("category", (b) => b.category_slug, (v) => name.get(v) ?? v, p.category) },
    { key: "author", title: "Developer", options: count("author", (b) => b.author_slug, (_v, b) => b.authorship ?? "Unknown", p.author) },
    { key: "format", title: "File type", options: count("format", (b) => b.file_format, (v) => v, p.format) },
    { key: "price", title: "Price", options: priceOptions },
    { key: "offer", title: "Offers", options: offers ? [{ value: "1", label: "On offer", count: offers, active: p.offer }] : [] },
  ] as Facet[]).filter((f) => f.options.length > 0);
}

export function paginate<T>(items: T[], page: number, size = 24) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pages);
  return { items: items.slice((current - 1) * size, current * size), page: current, pages, total: items.length };
}

export function listingHref(base: string, p: ListingParams, change: Partial<ListingParams>) {
  const next = { ...p, ...("page" in change ? {} : { page: 1 }), ...change };
  const params = new URLSearchParams();
  for (const key of KEYS) {
    const v = next[key];
    if (key === "offer") { if (v) params.set("offer", "1"); }
    else if (key === "page") { if (Number(v) > 1) params.set("page", String(v)); }
    else if (v) params.set(key, String(v));
  }
  const s = params.toString();
  return s ? `${base}?${s}` : base;
}
