import { sql, type Book } from "@/lib/db";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import AdminShell from "@/components/AdminShell";
import { PRODUCT_STATUSES, productStatus, type ProductStatus } from "@/lib/admin-catalogue";
import { currentPrice } from "@/lib/money";
import ProductTable, { type ProductRow } from "./ProductTable";
import CreateProduct from "./CreateProduct";
import SortSelect from "./SortSelect";
import { PRODUCT_SORTS, sortProducts, type ProductSort } from "@/lib/product-status";
import CloudinarySync from "./CloudinarySync";
import Pager from "@/components/admin/Pager";
import { resolveProductCover } from "@/lib/cloudinary-assets";

export const dynamic = "force-dynamic";
export const metadata = { title: "Products", robots: { index: false, follow: false } };

const PAGE = 20;

export default async function AdminProducts({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string; q?: string; status?: string; sort?: string; page?: string }>;
}) {
  const { notice, error, q = "", status = "", sort: sortParam = "", page = "1" } = await searchParams;
  if (!(await isAdmin())) redirect("/admin/login");

  const needle = q.trim().toLowerCase().slice(0, 100);
  const sort = (Object.hasOwn(PRODUCT_SORTS, sortParam) ? sortParam : "") as ProductSort;
  // not-on-sale is the older name of the Coming soon filter, kept so saved links still work.
  const wanted = status === "not-on-sale" ? "coming-soon" : status;
  const trendingOnly = wanted === "trending";
  const filter = (Object.hasOwn(PRODUCT_STATUSES, wanted) ? wanted : "") as ProductStatus | "";
  const [rows, categories, sold, history] = await Promise.all([
    sql`select * from books where coalesce(facts->>'_bundle_of', facts->>'_pack_of', '') = '' order by sort, title`,
    sql`select slug,name from categories order by sort,name`,
    sql`select book_slug, count(*)::int as orders from downloads group by book_slug`,
    // When each product was added and last changed, from the admin history.
    sql`select payload->>'slug' as slug, max(created_at) filter (where type='admin.book.created') as added, max(created_at) as changed
      from events where type like 'admin.book.%' group by 1`,
  ]);
  const categoryName = new Map((categories as { slug: string; name: string }[]).map((c) => [c.slug, c.name]));
  const orders = new Map((sold as { book_slug: string; orders: number }[]).map((s) => [s.book_slug, s.orders]));

  const iso = (value: unknown) => (value ? new Date(value as string).toISOString() : null);
  const dates = new Map((history as { slug: string; added: unknown; changed: unknown }[]).map((h) => [h.slug, { added: iso(h.added), changed: iso(h.changed) }]));

  const all = (rows as Book[]).map((b): ProductRow => {
    const price = currentPrice(b);
    return {
      slug: b.slug, title: b.title, cover: resolveProductCover(b.cover, b.title, b.slug), category: categoryName.get(b.category_slug ?? "") ?? null,
      format: b.file_format ?? "PDF", price: b.price_inr, salePrice: price.onSale ? price.price : null,
      orders: orders.get(b.slug) ?? 0, status: productStatus(b), editable: !b.third_party,
      added: dates.get(b.slug)?.added ?? null, trending: b.facts?._trending === "true", changed: dates.get(b.slug)?.changed ?? null,
    };
  });
  const counts = Object.fromEntries(Object.keys(PRODUCT_STATUSES).map((key) => [key, all.filter((r) => r.status === key).length])) as Record<ProductStatus, number>;
  const matches = sortProducts(all.filter((r) => (trendingOnly ? r.trending : !filter || r.status === filter)
    && (!needle || [r.title, r.slug, r.category ?? ""].some((v) => v.toLowerCase().includes(needle)))), sort);

  const pages = Math.max(1, Math.ceil(matches.length / PAGE));
  const current = Math.min(pages, Math.max(1, Number.parseInt(page, 10) || 1));
  const shown = matches.slice((current - 1) * PAGE, current * PAGE);
  const href = (next: { status?: string; page?: number }) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    const s = next.status ?? (trendingOnly ? "trending" : filter);
    if (s) params.set("status", s);
    if (sort) params.set("sort", sort);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    const query = params.toString();
    return `/admin/products${query ? `?${query}` : ""}`;
  };

  const create = <><a href="/admin/products/bulk-files" className="btn btn-ghost">Update files from a zip</a><CreateProduct /></>;

  return (
    <AdminShell active="books" title="Products" subtitle={`${all.length} products · ${counts["on-sale"]} on sale · ${counts["coming-soon"]} coming soon`} actions={create}>
      {notice && <p className="mb-4 rounded-2 border border-brand/30 bg-brand/5 px-4 py-3 text-[15px] text-brand" role="status">{notice}</p>}
      {error && <p className="mb-4 rounded-2 border border-danger/30 bg-danger/10 px-4 py-3 text-[15px] text-danger" role="alert">{error}</p>}
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="am-toolbar">
          <form method="get" className="am-product-filter" role="search">
            {(filter || trendingOnly) && <input type="hidden" name="status" value={trendingOnly ? "trending" : filter} />}
            <label className="sr-only" htmlFor="admin-product-search">Search products</label>
            <input id="admin-product-search" name="q" type="search" defaultValue={q} placeholder="Search name or category" className="field-input" />
            <button className="btn" type="submit">Search</button>
            <SortSelect key={sort} value={sort} />
            {(q || filter || trendingOnly || sort) && <a className="btn" href="/admin/products">Clear</a>}
          </form>
          <nav aria-label="Filter by status" className="am-chips">
            {([["", "All", all.length], ...Object.entries(PRODUCT_STATUSES).map(([key, label]) => [key, label, counts[key as ProductStatus]])] as [string, string, number][])
              .filter(([key, , n]) => !key || n > 0 || key === filter).map(([key, label, n]) =>
                <a key={key || "all"} href={href({ status: key, page: 1 })} aria-current={!trendingOnly && filter === key ? "page" : undefined}>{label} <span>{n}</span></a>)}
            <a href={href({ status: "trending", page: 1 })} aria-current={trendingOnly ? "page" : undefined}>Trending <span>{all.filter((r) => r.trending).length}</span></a>
          </nav>
        </div>

        {shown.length ? <ProductTable rows={shown} query={href({ page: current }).split("?")[1] ?? ""} />
          : <p className="p-8 text-center text-sm text-ink-soft">{all.length ? "No products match this search." : "No products yet. Use Add product to create the first one."}</p>}

        <Pager page={current} size={PAGE} total={matches.length} href={(page) => href({ page })} />
      </div>
      <details className="mt-4"><summary className="cursor-pointer font-medium text-ink-soft">Replace many product images with links</summary><div className="mt-3"><CloudinarySync /></div></details>
    </AdminShell>
  );
}
