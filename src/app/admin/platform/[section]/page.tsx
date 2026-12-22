import { PhoneList, PhoneRow } from "@/components/admin/PhoneList";
import { notFound, redirect } from "next/navigation";
import { ChevronDown, Save, Trash2, Plus, Eye, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { isAdmin } from "@/lib/admin-auth";
import { sql, getBook } from "@/lib/db";
import { contentSections, ensureBundleRows, getAdminContent, type ContentSection } from "@/lib/content";
import { bundleConfig, liveParts, titleKey, type BundleCollection } from "@/lib/bundles";
import type { Book } from "@/lib/db";
import { currentPrice } from "@/lib/money";
import ActionForm from "@/components/ActionForm";
import ModuleFields from "../ModuleFields";
import BookPicker, { type PickerBook } from "../BookPicker";
import TitleAndSlug from "../TitleAndSlug";
import RichTextField from "../RichTextField";
import ImageField from "@/components/ImageField";
import { STORE } from "@/lib/store";
import { ProductRowEditor, ProductRowList } from "../ProductRows";
import { ROWS, isRowKey, parseProductRows } from "@/lib/product-rows";
import { readSiteSetting } from "@/lib/site-settings";
import { bestsellerSlugs, getStoreBooks } from "@/lib/store-data";
import { listBooks } from "@/lib/listing";

export default async function ContentPage({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<{ type?: string; saved?: string; packs?: string; missing?: string; edit?: string; new?: string; q?: string; page?: string; row?: string; error?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { section } = await params;
  if (!contentSections.includes(section as ContentSection)) notFound();
  const selected = section as ContentSection;
  const { type, saved, packs, missing, edit, new: isNew, q: search = "", page = "1", row, error } = await searchParams;
  // Every bundle has its own product row (its price rules live there); older bundles and the starter ones get theirs here.
  if (selected === "collections") await ensureBundleRows();
  const anchors = new Map((selected === "collections" ? await sql`select slug, facts from books where coalesce(facts->>'_bundle_of', facts->>'_pack_of') is not null` as { slug: string; facts: Record<string, string> }[] : []).map((p) => [p.slug, p.facts]));
  const records = (await getAdminContent(selected))
    // Banners and their sections are managed on the Banners screens only.
    .filter(record => selected !== "modules" || (type ? record.type === type : record.type !== "banner" && record.type !== "banner-section"));
  const books = selected === "collections" ? (await sql`select b.slug, b.title, b.cover, b.price_inr, b.sale_price_inr, b.sale_starts_at, b.sale_ends_at, c.name as category from books b left join categories c on c.slug = b.category_slug where coalesce(b.facts->>'_bundle_of', b.facts->>'_pack_of', '') = '' order by b.title` as { slug: string; title: string; cover: string | null; price_inr: number; sale_price_inr: number | null; sale_starts_at: string | null; sale_ends_at: string | null; category: string | null }[])
    .map(({ price_inr, sale_price_inr, sale_starts_at, sale_ends_at, ...b }) => ({ ...b, price: currentPrice({ price_inr, sale_price_inr, sale_starts_at, sale_ends_at }).price })) : [];
  const collections = selected === "modules" ? await sql`select slug,title from content_collections order by title` as { slug: string; title: string }[] : [];
  const authors = selected === "modules" ? await sql`select id,name from author_profiles order by name` as { id: string; name: string }[] : [];
  const categories = selected === "modules" ? await sql`select slug,name from categories order by sort,name` as { slug: string; name: string }[] : [];
  const options = { books, collections, authors, categories, anchors };
  if (selected === "collections") {
    const editing = edit ? records.find((r) => String(r.slug) === edit) : undefined;
    const saved_ = saved && <p className="mb-6 rounded-2 border border-brand/30 bg-brand/5 px-4 py-3 text-[15px] text-brand" role="status">Saved. The store is updated.</p>;
    // The homepage product rows, as the store builds them right now.
    const rowSetting = (await readSiteSetting("product_rows")).value, rowChoices = parseProductRows(rowSetting);
    const [storeBooks, popularity] = await Promise.all([getStoreBooks(), bestsellerSlugs(90, 200)]);
    const rowShown = Object.fromEntries(ROWS.map((r) => [r.key, listBooks(storeBooks, r.key, popularity, rowSetting).map(({ title, slug }) => ({ title, slug }))])) as Parameters<typeof ProductRowList>[0]["shown"];
    if (isRowKey(row)) return <ProductRowEditor row={row} rows={rowChoices} books={books} shown={rowShown} saved={saved} error={error} />;
    // One bundle's form is its own screen, so the list stays short however many bundles there are.
    if (isNew === "1" || edit) return <section>
      <Link href="/admin/platform/collections" className="mb-5 inline-flex items-center gap-2 text-sm text-ink-soft hover:text-ink"><ArrowLeft size={16} aria-hidden />All bundles</Link>
      {edit && !editing ? <p className="text-sm text-ink-soft">That bundle no longer exists.</p>
        : <><h2 className="mb-4 break-words text-lg font-medium">{editing ? String(editing.title) : "New bundle"}</h2><Editor section={selected} record={editing ?? {}} {...options} /></>}
    </section>;
    const needle = search.trim().toLowerCase().slice(0, 80);
    const matches = records.filter((r) => !needle || String(r.title).toLowerCase().includes(needle) || String(r.slug).toLowerCase().includes(needle));
    const PAGE = 15, pages = Math.max(1, Math.ceil(matches.length / PAGE)), current = Math.min(pages, Math.max(1, Number.parseInt(page, 10) || 1));
    const shown = matches.slice((current - 1) * PAGE, current * PAGE);
    // What each bundle on this page sells for right now, as the store reads it.
    const priced = new Map(await Promise.all(shown.map(async (r) => [String(r.slug), await getBook(String(r.slug))] as const)));
    // The store sells only the TDLs in a bundle that are on sale themselves; the rest are listed here so the gap is visible.
    const memberSlugs = [...new Set(shown.flatMap((r) => Array.isArray(r.book_slugs) ? r.book_slugs as string[] : []))];
    const pool = memberSlugs.length ? await sql`select * from books where slug = any(${memberSlugs}) or regexp_replace(lower(title), '[^a-z0-9]', '', 'g') in (select regexp_replace(lower(title), '[^a-z0-9]', '', 'g') from books where slug = any(${memberSlugs}))` as Book[] : [];
    const titleOf = new Map(pool.map((b) => [b.slug, b.title]));
    const notLive = new Map(shown.map((r) => { const all = Array.isArray(r.book_slugs) ? r.book_slugs as string[] : [];
      const parts = liveParts(r as unknown as BundleCollection, pool);
      const live = new Set(parts.map((b) => b.slug)), liveTitles = new Set(parts.map((b) => titleKey(b.title)));
      return [String(r.slug), all.filter((s) => !live.has(s) && !liveTitles.has(titleKey(titleOf.get(s) ?? ""))).map((s) => titleOf.get(s) ?? `${s} (deleted)`)] as const; }));
    const inr = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", paise % 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 })}`;
    const href = (n: number) => `/admin/platform/collections?${new URLSearchParams({ ...(needle ? { q: needle } : {}), ...(n > 1 ? { page: String(n) } : {}) })}`;
    return <section>
      {saved_}
      {packs !== undefined && <p className="mb-6 rounded-2 border border-brand/30 bg-brand/5 px-4 py-3 text-[15px] text-brand" role="status">
        {Number(packs) > 0 ? `Created ${packs} bundle${packs === "1" ? "" : "s"}.` : "The starter bundles already exist; nothing was changed."}
        {Number(missing) > 0 && ` ${missing} add-on title${missing === "1" ? "" : "s"} from your list ${missing === "1" ? "was" : "were"} not found in Products, so those are left out until you add them.`}</p>}
      <div className="mb-5 flex flex-wrap items-center gap-3 [&>form]:flex-[1_1_240px]">
        <form method="get" role="search" className="am-toolbar-search">
          <label className="sr-only" htmlFor="collection-search">Search bundles</label>
          <input id="collection-search" name="q" defaultValue={search} placeholder="Search by name or web address" className="field-input" />
          <button className="btn btn-ghost" type="submit">Search</button>
        </form>
        <Link href="/admin/platform/collections?new=1" className="btn btn-primary"><Plus size={16} aria-hidden />New bundle</Link>
      </div>
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <PhoneList label="Bundles">{shown.map((r) => { const slug = String(r.slug), book = priced.get(slug), all = Array.isArray(r.book_slugs) ? (r.book_slugs as string[]).length : 0, out = notLive.get(slug) ?? [];
          return <PhoneRow key={slug} href={`/admin/platform/collections?edit=${encodeURIComponent(slug)}`} title={String(r.title)} end={book?.active ? inr(book.sale_price_inr ?? book.price_inr) : undefined}
            meta={<><span className={`am-pill ${r.status === "published" ? "good" : ""}`}>{shownLabel(r)}</span><span className={out.length ? "text-danger" : ""}>{out.length ? `${all - out.length} of ${all} add-ons on sale` : `${all} add-ons`}</span></>} />; })}</PhoneList>
        <table className="am-desk w-full text-left text-sm">
          <thead className="border-b border-line bg-bg-2 text-xs uppercase tracking-wide text-ink-soft"><tr>
            <th className="p-3 font-medium">Bundle</th><th className="p-3 font-medium">TDLs</th><th className="p-3 font-medium">Price</th><th className="p-3 font-medium">Status</th></tr></thead>
          <tbody>{shown.map((r) => { const slug = String(r.slug), book = priced.get(slug);
            return <tr key={slug} className="border-b border-line last:border-0 hover:bg-bg-2">
              <td className="p-3"><Link href={`/admin/platform/collections?edit=${encodeURIComponent(slug)}`} className="font-medium text-brand hover:underline">{String(r.title)}</Link><span className="block text-xs text-ink-mute">{slug}</span></td>
              <td className="p-3">{(() => { const all = Array.isArray(r.book_slugs) ? (r.book_slugs as string[]).length : 0, out = notLive.get(slug) ?? [];
                return out.length ? <><span className="font-medium">{all - out.length} of {all} on sale</span>
                  <span className="block text-xs text-danger">Not in the bundle for buyers until on sale: {out.join(", ")}</span></> : all; })()}</td>
              <td className="p-3">{book?.active ? <>{inr(book.sale_price_inr ?? book.price_inr)}{book.sale_price_inr ? <span className="ml-2 text-xs text-ink-mute line-through">{inr(book.price_inr)}</span> : null}</> : <span className="text-ink-mute">Not for sale yet</span>}</td>
              <td className="p-3"><span className={`am-pill ${r.status === "published" ? "good" : ""}`}>{shownLabel(r)}</span></td></tr>; })}</tbody></table>
        {!shown.length && <p className="p-8 text-center text-sm text-ink-soft">{records.length ? "No bundles match this search." : "No bundles yet. Create one, or create the starter bundles below."}</p>}
      </div>
      {pages > 1 && <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pages">
        {current > 1 ? <Link className="btn btn-ghost" href={href(current - 1)}>Previous</Link> : <span />}
        <span className="text-ink-soft">Page {current} of {pages} · {matches.length} bundles</span>
        {current < pages ? <Link className="btn btn-ghost" href={href(current + 1)}>Next</Link> : <span />}
      </nav>}
      <ProductRowList rows={rowChoices} shown={rowShown} />
      <form method="post" action="/api/admin/platform/starter-packs" className="mt-8 flex flex-wrap items-center gap-4 rounded-2 border border-line bg-bg-2 p-4">
        <div className="min-w-0 flex-[1_1_240px] text-sm"><p className="font-medium">Starter bundles</p>
          <p className="text-ink-soft">Creates the five bundles and the complete one from your products, matched by name, at {STORE.packDiscountPercent}% off. Existing bundles are not changed. Open any bundle to change its TDLs, words, image and price.</p></div>
        <button type="submit" className="btn btn-ghost"><Plus size={16} aria-hidden />Create starter bundles</button></form>
    </section>;
  }
  return <section>
    {saved && <p className="mb-6 rounded-2 border border-brand/30 bg-brand/5 px-4 py-3 text-[15px] text-brand" role="status">Saved. The store is updated.</p>}
    <details className="am-card mb-4 p-4"><summary className="flex cursor-pointer items-center gap-2 text-sm font-medium"><Plus size={16} aria-hidden />New {section === "authors" ? "developer" : section === "testimonials" ? "testimonial" : section === "media" ? "media item" : "module"}</summary><div className="pt-5"><Editor section={selected} record={selected === "modules" && type ? { type } : {}} {...options} /></div></details>
    {!records.length && <p className="text-sm text-ink-soft">No {section === "authors" ? "developers" : section} yet.</p>}
    <div className="am-card am-folds">{records.map(record => <details key={String(record.id ?? record.slug)}><summary><span className="am-fold-name">{String(record.title)}</span>
      {selected === "modules" && <span className="am-fold-note">{MODULE_NAMES[String(record.type)] ?? String(record.type).replace(/-/g, " ")}</span>}<span className={`am-pill ${record.status === "published" ? "good" : ""}`}>{shownLabel(record)}</span><ChevronDown size={18} aria-hidden /></summary>
      <div className="am-fold-body"><Editor section={selected} record={record} {...options} /></div></details>)}</div>
  </section>;
}

const MODULE_NAMES: Record<string, string> = { hero: "Hero", banner: "Banner", "banner-section": "Banner section", announcement: "Announcement", promo: "Promo", "genre-switcher": "Category switcher", text: "Text", collection: "Bundle", author: "Developer" };
const shownLabel = (r: Record<string, unknown>) => r.status !== "published" ? "Hidden" : r.publish_at && Date.parse(String(r.publish_at)) > Date.now() ? "Scheduled" : r.ends_at && Date.parse(String(r.ends_at)) <= Date.now() ? "Ended" : "Shown";
// Dates are entered and shown in India time; the save route reads them that way.
const indiaTime = (v: unknown) => v ? new Date(Date.parse(String(v)) + 330 * 60000).toISOString().slice(0, 16) : "";

function Editor({ section, record = {}, books, collections, authors, categories, anchors }: { section: ContentSection; record?: Record<string, unknown>; anchors: Map<string, Record<string, string>>; books: PickerBook[]; collections: { slug: string; title: string }[]; authors: { id: string; name: string }[]; categories: { slug: string; name: string }[] }) {
  const id = String(record.id ?? record.slug ?? "");
  const field = (name: string, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => <label className="text-sm">{label}<input name={name} className="field-input mt-1" defaultValue={String(record[name] ?? "")} {...extra} /></label>;
  const isModule = !["collections", "authors"].includes(section);
  return <ActionForm key={`${id}:${String(record.updated_at ?? "new")}`} action="/api/admin/platform/content">
    <input type="hidden" name="section" value={section} /><input type="hidden" name="id" value={id} /><input type="hidden" name="updated_at" value={record.updated_at instanceof Date ? record.updated_at.toISOString() : String(record.updated_at ?? "")} />
    <div className="grid gap-4 sm:grid-cols-2">
      {section === "collections"
        ? <TitleAndSlug title={String(record.title ?? "")} slug={String(record.slug ?? "")} locked={Boolean(id)} />
        : field("title", section === "authors" ? "Name" : "Title", { required: true, maxLength: 200 })}
      {isModule && <ModuleFields key={String(record.updated_at ?? "new")} section={section} type={String(record.type ?? (section === "testimonials" ? "testimonial" : section === "media" ? "media" : "text"))} payload={(record.payload ?? {}) as Record<string, unknown>} collections={collections} authors={authors} categories={categories} />}
      <div className="sm:col-span-2 sm:max-w-md"><ImageField name="image_url" value={String(record.image_url ?? "")}
        label={section === "authors" ? "Logo or photo" : section === "collections" ? "Bundle image" : "Image"}
        ratio={section === "authors" ? "1 / 1" : "4 / 3"} crop={section === "collections" || section === "authors"} expect={section === "authors" ? { width: 400, height: 400 } : section === "collections" ? { width: 1200, height: 900 } : undefined}
        hint={section === "collections" ? "Shown on the bundle's page and in the store (4:3, about 1200 × 900). JPEG, PNG or WebP, up to 5 MB." : undefined} /></div>
      {isModule && <div className="sm:col-span-2 sm:max-w-md"><ImageField name="mobile_image_url" label="Mobile image (optional)" value={String(record.mobile_image_url ?? "")} ratio="4 / 5" /></div>}
      {isModule && field("link_url", "Link URL", { maxLength: 2000 })}
      {isModule && field("link_label", "Link label", { maxLength: 100 })}
    </div>
    {section === "collections"
      ? <RichTextField name="body" label="Description (shown on the bundle's page)" value={String(record.body ?? "")} />
      : <label className="text-sm">{section === "authors" ? "About the developer" : section === "testimonials" ? "Quote" : "Copy"}<textarea name="body" className="field-input mt-1" rows={4} maxLength={20000} defaultValue={String(record.body ?? (record.payload as Record<string, unknown> | undefined)?.quote ?? "")} /></label>}
    {section === "collections" && <BookPicker books={books} selected={Array.isArray(record.book_slugs) ? record.book_slugs as string[] : []} pricing={bundleConfig({ facts: anchors.get(id) })} />}
    <div className="grid gap-4 sm:grid-cols-3">
      <label className="text-sm">Status<select name="status" className="field-input mt-1" defaultValue={String(record.status ?? "published")}><option value="published">Shown on the store</option><option value="draft">Hidden</option>{record.status === "archived" && <option value="archived">Hidden (archived)</option>}</select></label>
      {field("publish_at", "Show from (India time, optional)", { type: "datetime-local", defaultValue: indiaTime(record.publish_at) })}
      {isModule && field("ends_at", "Hide after (India time, optional)", { type: "datetime-local", defaultValue: indiaTime(record.ends_at) })}
      {section !== "authors" && field("sort", "Sort order", { type: "number", min: -100000, max: 100000, step: 1 })}
    </div>
    <div className="flex flex-wrap gap-3"><button name="action" value="save" type="submit" className="btn btn-primary"><Save size={16} aria-hidden />Save</button>{id && <><Link href={`/admin/platform/preview?section=${section}&id=${encodeURIComponent(id)}`} className="btn btn-ghost" target="_blank" rel="noopener noreferrer"><Eye size={16} aria-hidden />Preview saved</Link><button name="action" value="delete" type="submit" formNoValidate className="btn btn-ghost"><Trash2 size={16} aria-hidden />Delete</button></>}</div>
  </ActionForm>;
}
