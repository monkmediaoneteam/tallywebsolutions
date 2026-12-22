import ActionForm from "@/components/ActionForm";
import type { Book } from "@/lib/db";
import { FILE_TYPE_KEYS, FILE_TYPES } from "@/lib/file-types";
import type { GstConfig } from "@/lib/gst";
import GstFields from "./GstFields";

const input = "field-input mt-1";

// Fields left over from the catalogue's book days. They are not shown, but are sent back unchanged so saving never clears them.
const KEPT = ["authorship", "author_slug", "publisher", "language", "edition", "year", "isbn", "pages", "cover"] as const;

// The details form on a product's edit page. Each setting has one home: discounts on the Offers screen,
// On sale, Coming soon or Hidden in the Status card, the file and cover image in the Files card.
export default function ProductForm({ book, categories, gst }: { book: Book; categories: { slug: string; name: string }[]; gst: GstConfig }) {
  const field = (name: keyof Book | string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <label className="text-sm">{label}<input name={name} className={input} defaultValue={String((book as Record<string, unknown>)[name] ?? "")} {...props} /></label>;
  return <section className="rounded-xl border border-line bg-white p-5" aria-labelledby="details-heading">
    <h2 id="details-heading" className="font-semibold">Product details</h2>
    <ActionForm action="/api/admin/products"><div className="mt-4 grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="action" value="save" /><input type="hidden" name="slug" value={book.slug} />
      {KEPT.map((name) => <input key={name} type="hidden" name={name} value={String((book as Record<string, unknown>)[name] ?? "")} />)}
      {/* The status is changed in the Status card; saving details keeps it as it is. */}
      {book.active && <input type="hidden" name="active" value="on" />}
      {field("title", "Name", { required: true, maxLength: 200 })}
      {field("subtitle", "Tagline", { maxLength: 200, placeholder: "One line on what it does" })}
      <label className="text-sm">Category<select name="category_slug" className={input} defaultValue={book.category_slug ?? ""}><option value="">None</option>{categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
      <label className="text-sm">File type<select name="file_format" className={input} defaultValue={book.file_format ?? "PDF"}>{FILE_TYPE_KEYS.map((key) => <option key={key} value={key.toUpperCase()}>{FILE_TYPES[key].label}</option>)}</select></label>
      {field("price_inr", "Regular price (₹)", { required: true, inputMode: "decimal", defaultValue: (book.price_inr / 100).toFixed(2) })}
      <GstFields rate={String(book.facts?._gst_rate ?? "")} mode={String(book.facts?._gst_mode ?? "")} storeRate={gst.ratePercent} storeMode={gst.mode} />
      <label className="text-sm">Launch date (optional)<input name="release_date" type="date" min="2000-01-01" className={input} defaultValue={book.release_date ? new Date(book.release_date).toISOString().slice(0, 10) : ""} />
        <span className="mt-1 block text-xs text-ink-soft">Used to put the newest products first in the store. It does not change the status.</span></label>
      <label className="text-sm">Price while Coming soon<select name="soon_price" className={input} defaultValue={book.facts?._hide_price === "true" ? "hide" : "show"}>
        <option value="show">Show the price</option><option value="hide">Hide the price</option></select>
        <span className="mt-1 block text-xs text-ink-soft">The price always shows once the product is On sale.</span></label>
      <label className="flex items-start gap-3 rounded-2 border border-line p-3 text-sm sm:col-span-2"><input type="checkbox" name="trending" defaultChecked={book.facts?._trending === "true"} className="mt-0.5 h-5 w-5 shrink-0 accent-[color:var(--color-brand)]" />
        <span><span className="font-medium">Trending</span><span className="block text-xs text-ink-soft">Shows it in the Trending row on the homepage and on its See all page. Works with On sale or Coming soon; a Hidden product stays hidden.</span></span></label>
      <label className="text-sm sm:col-span-2">Short description<textarea name="description" rows={3} className={input} defaultValue={book.description ?? ""} /></label>
      <label className="text-sm sm:col-span-2">About the product<textarea name="long_description" rows={6} className={input} defaultValue={book.long_description ?? ""} /></label>
      <label className="text-sm">Features (one per line)<textarea name="highlights" rows={5} className={input} placeholder={"Shows GSTIN party name on vouchers\nWorks in TallyPrime 4 and later"} defaultValue={(book.highlights || []).join("\n")} /></label>
      <label className="text-sm">Specifications (Key: Value per line)<textarea name="facts" rows={5} className={input} placeholder={"Compatible with: TallyPrime 4.x, 5.x\nLicence: Single site"} defaultValue={Object.entries(book.facts || {}).filter(([k]) => !k.startsWith("_")).map(([k, v]) => `${k}: ${v}`).join("\n")} /></label>
      <p className="text-sm text-ink-soft sm:col-span-2">Changing the file type of an On sale product moves it to Coming soon until you choose On sale again. Discounts are set on the Offers screen.</p>
      <button className="btn btn-primary justify-self-start" type="submit">Update product</button>
    </div></ActionForm>
  </section>;
}
