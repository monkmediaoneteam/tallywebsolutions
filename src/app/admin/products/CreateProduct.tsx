"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import ActionForm from "@/components/ActionForm";
import { SLUG_MAX, slugify } from "@/lib/slug";
import { PRODUCT_STATUSES, STATUS_CHOICES } from "@/lib/product-status";

// "Add product": name, price and where it starts (Coming soon or Hidden). No file is needed yet. The web address fills itself in from the name. It can still be edited; once edited it stops following the name.
export default function CreateProduct() {
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [edited, setEdited] = useState(false);
  const [status, setStatus] = useState("coming-soon");
  const shown = edited ? slug : slugify(title);
  return <details className="sm:relative">
    <summary className="btn btn-primary cursor-pointer list-none"><Plus size={16} aria-hidden="true" />Add product</summary>
    <ActionForm action="/api/admin/products" className="fixed inset-x-4 bottom-4 z-40 grid max-h-[85dvh] gap-3 overflow-y-auto sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:mt-2 sm:max-h-none sm:w-[360px] rounded-xl border border-line bg-white p-4 shadow-lg">
      <input type="hidden" name="action" value="create" />
      <label className="text-sm">Name<input name="title" required maxLength={200} autoFocus value={title} onChange={(e) => setTitle(e.target.value)} className="field-input mt-1 w-full" placeholder="Find Party Name from GSTIN" /></label>
      <label className="text-sm">Price (₹), optional<input name="price" inputMode="decimal" maxLength={20} pattern="[0-9]+([.][0-9]{1,2})?" title="A price in rupees, like 299 or 249.50" className="field-input mt-1 w-full" placeholder="299" /></label>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm">Status</legend>
        {STATUS_CHOICES.filter((c) => c.value !== "on-sale").map((c) => <label key={c.value} className={`flex cursor-pointer items-start gap-2 rounded-2 border p-3 text-sm ${status === c.value ? "border-brand bg-brand/5" : "border-line"}`}>
          <input type="radio" name="status" value={c.value} checked={status === c.value} onChange={() => setStatus(c.value)} className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--color-brand)]" />
          <span><span className="block font-medium">{PRODUCT_STATUSES[c.value]}</span><span className="text-xs text-ink-soft">{c.hint}</span></span></label>)}
        <p className="text-xs text-ink-soft">To sell it, add its file on the next page and choose On sale.</p>
      </fieldset>
      <label className="text-sm">Web address
        <span className="mt-1 flex items-center rounded-2 border border-line bg-bg-2 pl-3 text-sm text-ink-soft focus-within:border-brand">
          <span className="shrink-0">/products/</span>
          <input name="slug" maxLength={SLUG_MAX} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={shown}
            onChange={(e) => { setEdited(true); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-{2,}/g, "-").replace(/^-/, "")); }}
            onBlur={() => setSlug((s) => slugify(s))}
            className="min-w-0 flex-1 border-0 bg-transparent py-2 pr-3 text-ink outline-none" aria-describedby="slug-hint" />
        </span>
      </label>
      <p id="slug-hint" className="text-xs text-ink-soft">Made from the name. Edit it only if you want a different address{edited ? " · " : "."}
        {edited && <button type="button" className="underline" onClick={() => { setEdited(false); setSlug(""); }}>use the name again</button>}</p>
      <button className="btn btn-primary" type="submit" disabled={!title.trim()}>{status === "coming-soon" ? "Add to Coming soon" : "Add as Hidden"}</button>
    </ActionForm>
  </details>;
}
