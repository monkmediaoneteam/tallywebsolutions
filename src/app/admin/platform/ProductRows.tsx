import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import ActionForm from "@/components/ActionForm";
import BookPicker, { type PickerBook } from "./BookPicker";
import { ROWS, type ProductRows, type RowKey } from "@/lib/product-rows";

type Shown = Record<RowKey, { title: string; slug: string }[]>;
const names = (list: { title: string }[]) => list.length ? `${list.slice(0, 3).map((b) => b.title).join(", ")}${list.length > 3 ? ` and ${list.length - 3} more` : ""}` : "Nothing yet, so the row is not shown.";

/** The list on the Bundles screen: each homepage row, who picks its products, and what it shows now. */
export function ProductRowList({ rows, shown }: { rows: ProductRows; shown: Shown }) {
  return <section className="mt-8" aria-labelledby="rows-heading">
    <h2 id="rows-heading" className="text-lg font-semibold">Homepage product rows</h2>
    <p className="mt-1 text-sm text-ink-soft">Choose the products in each row, or let the store choose. Turn rows on or off under <Link className="underline" href="/admin/homepage">Homepage sections</Link> → Product rows.</p>
    <ul className="am-card am-folds mt-3">{ROWS.map((r) => {
      const picked = rows[r.key].mode === "picked";
      return <li key={r.key}><Link href={`/admin/platform/collections?row=${r.key}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-bg-2">
        <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 font-medium">{rows[r.key].title}<span className={`am-pill ${picked ? "brand" : ""}`}>{picked ? "Hand-picked" : "Automatic"}</span></span>
          {rows[r.key].tagline && <span className="mt-0.5 block text-[13px] text-ink-soft">“{rows[r.key].tagline}”</span>}
          <span className="mt-0.5 block text-[13px] text-ink-soft">{shown[r.key].length} {shown[r.key].length === 1 ? "product" : "products"} · {names(shown[r.key])}</span></span>
        <ChevronRight size={18} className="shrink-0 text-ink-mute" aria-hidden="true" /></Link></li>;
    })}</ul>
  </section>;
}

/** One row's own screen: Automatic or Hand-picked, and the products. */
export function ProductRowEditor({ row, rows, books, shown, saved, error }: { row: RowKey; rows: ProductRows; books: PickerBook[]; shown: Shown; saved?: string; error?: string }) {
  const def = ROWS.find((r) => r.key === row)!, choice = rows[row], trending = row === "trending";
  const selected = trending ? shown.trending.map((b) => b.slug) : choice.slugs;
  return <section>
    <Link href="/admin/platform/collections" className="mb-5 inline-flex items-center gap-2 text-sm text-ink-soft hover:text-ink"><ArrowLeft size={16} aria-hidden />Bundles and rows</Link>
    <h2 className="text-lg font-medium">{choice.title}</h2>
    {saved && <p className="mt-4 rounded-2 border border-brand/30 bg-brand/5 px-4 py-3 text-[15px] text-brand" role="status">Saved. The homepage and its See all page are updated.</p>}
    {error && <p className="mt-4 rounded-2 border border-danger/30 bg-danger/10 px-4 py-3 text-[15px] text-danger" role="alert"><strong>Not saved.</strong> {error}</p>}
    <ActionForm action="/api/admin/product-rows"><div className="mt-4 grid gap-5">
      <input type="hidden" name="row" value={row} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">Row name<input name="title" required maxLength={60} defaultValue={choice.title} className="field-input mt-1" />
          <span className="mt-1 block text-xs text-ink-soft">Also the heading of its See all page.</span></label>
        <label className="text-sm">Line under the name<input name="tagline" maxLength={120} defaultValue={choice.tagline} placeholder="Leave empty for no line" className="field-input mt-1" /></label>
      </div>
      {trending ? <p className="text-sm text-ink-soft">Choose the products and their order. This is the same as each product&apos;s Trending tick box. A Hidden product is never shown.</p>
        : <fieldset className="grid gap-2"><legend className="mb-1 text-sm font-medium">Who chooses the products</legend>
          <label className="flex items-start gap-3 rounded-2 border border-line p-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand/5"><input type="radio" name="mode" value="auto" defaultChecked={choice.mode === "auto"} className="mt-0.5 h-5 w-5 accent-[color:var(--color-brand)]" />
            <span><span className="font-medium">Automatic</span><span className="block text-ink-soft">{def.auto} Shows now: {names(rows[row].mode === "auto" ? shown[row] : [])}</span></span></label>
          <label className="flex items-start gap-3 rounded-2 border border-line p-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand/5"><input type="radio" name="mode" value="picked" defaultChecked={choice.mode === "picked"} className="mt-0.5 h-5 w-5 accent-[color:var(--color-brand)]" />
            <span><span className="font-medium">Hand-picked</span><span className="block text-ink-soft">Only the products chosen below, in that order.{row === "soon" ? " Only those still Coming soon are shown." : row === "offers" ? " Only those with a lower price right now are shown." : row === "new" || row === "bestsellers" ? " Coming soon products are left out." : ""}</span></span></label>
        </fieldset>}
      <div className="am-row-picker"><BookPicker books={books} selected={selected} /></div>
      <button className="btn btn-primary justify-self-start" type="submit">Save row</button>
    </div></ActionForm>
  </section>;
}
