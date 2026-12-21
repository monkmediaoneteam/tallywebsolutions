// The one set of words for a product's status, used on every admin screen. Kept free of server imports so client components can use it.
export const PRODUCT_STATUSES = {
  "on-sale": "On sale",
  "coming-soon": "Coming soon",
  hidden: "Hidden",
  submission: "Developer submission",
} as const;
export type ProductStatus = keyof typeof PRODUCT_STATUSES;

/** The statuses an admin can choose, with what each one means for customers. */
export const STATUS_CHOICES = [
  { value: "on-sale", hint: "Customers can see it and buy it." },
  { value: "coming-soon", hint: "Customers can see it but not buy it. Add the file later." },
  { value: "hidden", hint: "Only you can see it." },
] as const;
export type StatusChoice = (typeof STATUS_CHOICES)[number]["value"];
export const isStatusChoice = (value: unknown): value is StatusChoice => STATUS_CHOICES.some((c) => c.value === value);

export const PRODUCT_SORTS = {
  "": "Newest added",
  oldest: "Oldest added",
  changed: "Recently changed",
  name: "Name, A to Z",
  "price-asc": "Price, low to high",
  "price-desc": "Price, high to low",
  orders: "Most orders",
} as const;
export type ProductSort = keyof typeof PRODUCT_SORTS;
type Sortable = { title: string; price: number; salePrice: number | null; orders: number; added: string | null; changed: string | null };

/** Sorts the admin list. A product with no recorded date goes last, whichever way the dates run. */
export function sortProducts<T extends Sortable>(rows: T[], sort: ProductSort): T[] {
  const name = (a: T, b: T) => a.title.localeCompare(b.title);
  const date = (key: "added" | "changed", dir: 1 | -1) => (a: T, b: T) => {
    const x = a[key], y = b[key];
    if (!x || !y) return x ? -1 : y ? 1 : name(a, b);
    return dir * x.localeCompare(y) || name(a, b);
  };
  const price = (r: T) => r.salePrice ?? r.price;
  const compare: Record<ProductSort, (a: T, b: T) => number> = {
    "": date("added", -1), oldest: date("added", 1), changed: date("changed", -1), name,
    "price-asc": (a, b) => price(a) - price(b) || name(a, b), "price-desc": (a, b) => price(b) - price(a) || name(a, b),
    orders: (a, b) => b.orders - a.orders || name(a, b),
  };
  return [...rows].sort(compare[sort]);
}
