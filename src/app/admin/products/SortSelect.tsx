"use client";

import { PRODUCT_SORTS, type ProductSort } from "@/lib/product-status";

// Inside the search form, so changing the order keeps the current search and status.
export default function SortSelect({ value }: { value: ProductSort }) {
  return <label className="flex shrink-0 items-center gap-2 text-sm text-ink-soft"><span className="whitespace-nowrap">Sort by</span>
    <select name="sort" defaultValue={value} className="field-input w-auto text-ink" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
      {Object.entries(PRODUCT_SORTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>;
}
