"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import { PRODUCT_STATUSES, STATUS_CHOICES, type ProductStatus, type StatusChoice } from "@/lib/product-status";
import RowMenu from "@/components/admin/RowMenu";
import { PhoneList, shortDay } from "@/components/admin/PhoneList";
import StatusBadge from "./StatusBadge";

export type ProductRow = {
  slug: string;
  title: string;
  cover: string | null;
  category: string | null;
  format: string;
  price: number;
  salePrice: number | null;
  orders: number;
  status: ProductStatus;
  added: string | null; // ISO dates from the admin history; null when it was never recorded
  changed: string | null;
  trending: boolean;
  editable: boolean; // developer submissions are changed through their own page, not bulk actions
};

type Pending = { op: StatusChoice | "delete" | "trending-add" | "trending-remove"; slugs: string[] };
const TREND = { "trending-add": "Add to Trending", "trending-remove": "Remove from Trending" } as const;
const isTrend = (op: Pending["op"]): op is keyof typeof TREND => op in TREND;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Whole rupees without .00, for the narrow list.
const short = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

function AdminThumb({ cover, format }: { cover: string | null; format: string }) {
  const [broken, setBroken] = useState(false);
  if (!cover || broken) {
    return <span className="grid h-10 w-10 shrink-0 place-items-center rounded-1 bg-bg-3 text-[10px] text-ink-soft" aria-hidden="true">{format}</span>;
  }
  return <img src={cover} alt="" onError={() => setBroken(true)} className="h-10 w-10 shrink-0 rounded-1 border border-line object-cover" />;
}

// The products list: select rows (or all on this page), then change their status or delete them together.
// Every action posts to the products API, which checks it again and reports what it did.
export default function ProductTable({ rows, query = "" }: { rows: ProductRow[]; query?: string }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [picking, setPicking] = useState(false); // phones: tapping a row selects it instead of opening it
  const [pending, setPending] = useState<Pending | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const all = useRef<HTMLInputElement>(null);
  const selectable = rows.filter((r) => r.editable).map((r) => r.slug);
  const count = selectable.filter((slug) => selected.has(slug)).length;
  const allChecked = selectable.length > 0 && count === selectable.length;

  useEffect(() => { if (all.current) all.current.indeterminate = count > 0 && !allChecked; }, [count, allChecked]);
  useEffect(() => { if (pending) dialog.current?.showModal(); else dialog.current?.close(); }, [pending]);

  const toggle = (slug: string) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(slug)) next.delete(slug); else next.add(slug);
    return next;
  });
  const chosen = selectable.filter((slug) => selected.has(slug));
  const titleOf = (slug: string) => rows.find((r) => r.slug === slug)?.title ?? slug;
  const confirmText = pending && (pending.slugs.length === 1 ? `“${titleOf(pending.slugs[0])}”` : `${pending.slugs.length} products`);

  const stop = () => { setPicking(false); setSelected(new Set()); };
  return <>
    <div className="am-pick-bar">{picking
      ? <><span aria-live="polite">{count ? `${count} selected` : "Tap products to select"}</span><button type="button" onClick={() => setSelected(allChecked ? new Set() : new Set(selectable))}>{allChecked ? "Select none" : "Select all"}</button><button type="button" onClick={stop}>Done</button></>
      : <><span>{rows.length} on this page</span><button type="button" disabled={!selectable.length} onClick={() => setPicking(true)}>Select</button></>}</div>
    <PhoneList label="Products">{rows.map((r) => {
      const edit = `/admin/products/${encodeURIComponent(r.slug)}`, on = selected.has(r.slug);
      const text = <>
        <p className="am-row-meta"><StatusBadge status={r.status} />{r.trending && <span className="am-pill brand">Trending</span>}
          <span className="font-medium text-ink">{r.salePrice ? <>{short(r.salePrice)} <s className="font-normal text-ink-soft">{short(r.price)}</s></> : r.price > 0 ? short(r.price) : <span className="font-normal text-ink-soft">No price</span>}</span>
          {r.added && <span>{shortDay(r.added)}</span>}</p></>;
      return <li key={r.slug} className={on ? "on" : undefined}>
        {picking && <input id={`pick-${r.slug}`} type="checkbox" checked={on} disabled={!r.editable} onChange={() => toggle(r.slug)} aria-label={`Select ${r.title}`} />}
        <AdminThumb cover={r.cover} format={r.format} />
        <div className="am-row-text">{picking ? <label htmlFor={`pick-${r.slug}`} className="am-row-title">{r.title}</label> : <a href={edit} className="am-row-title">{r.title}</a>}{text}</div>
        {!picking && <RowMenu name={r.title} actions={[{ label: "Edit", icon: "edit", href: edit }, { label: "View in store", icon: "open", href: `/products/${encodeURIComponent(r.slug)}`, newTab: true },
          ...(r.editable ? [{ label: r.trending ? "Remove from Trending" : "Add to Trending", icon: "trend", run: () => setPending({ op: r.trending ? "trending-remove" : "trending-add", slugs: [r.slug] }) }, ...STATUS_CHOICES.filter((c) => c.value !== r.status).map((c) => ({ label: `Set to ${PRODUCT_STATUSES[c.value]}`, icon: c.value === "hidden" ? "hide" : "show", run: () => setPending({ op: c.value, slugs: [r.slug] }) })),
            { label: "Delete", icon: "delete", danger: true, run: () => setPending({ op: "delete", slugs: [r.slug] }) }] : [])]} />}
      </li>;
    })}</PhoneList>
    {picking && count > 0 && <div className="am-bulk"><span>Set {count} to</span>
      <div>{STATUS_CHOICES.map((c) => <button key={c.value} type="button" className="btn" onClick={() => setPending({ op: c.value, slugs: chosen })}>{PRODUCT_STATUSES[c.value]}</button>)}
        <button type="button" className="btn" onClick={() => setPending({ op: "trending-add", slugs: chosen })}>Trending</button>
        <button type="button" className="btn btn-danger" aria-label="Delete the selected products" onClick={() => setPending({ op: "delete", slugs: chosen })}><Trash2 size={17} aria-hidden="true" /></button></div></div>}

    <div className={`am-desk flex min-h-12 flex-wrap items-center gap-2 border-b border-line px-4 py-2 ${count ? "bg-brand/5" : ""}`} aria-live="polite">
      {count ? <>
        <span className="mr-auto text-sm font-medium">{count} selected</span>
        <span className="text-sm text-ink-soft">Set to</span>
        {STATUS_CHOICES.map((c) => <button key={c.value} type="button" className="btn btn-ghost min-h-9 px-3 py-1.5 text-sm" onClick={() => setPending({ op: c.value, slugs: chosen })}>{PRODUCT_STATUSES[c.value]}</button>)}
        <button type="button" className="btn btn-ghost min-h-9 px-3 py-1.5 text-sm" onClick={() => setPending({ op: "trending-add", slugs: chosen })}>Add to Trending</button>
        <button type="button" className="btn btn-ghost min-h-9 px-3 py-1.5 text-sm" onClick={() => setPending({ op: "trending-remove", slugs: chosen })}>Remove from Trending</button>
        <button type="button" className="btn btn-ghost min-h-9 px-3 py-1.5 text-sm text-danger" onClick={() => setPending({ op: "delete", slugs: chosen })}><Trash2 size={15} aria-hidden="true" />Delete</button>
        <button type="button" className="px-2 text-sm text-ink-soft underline" onClick={() => setSelected(new Set())}>Clear</button>
      </> : <span className="text-sm text-ink-soft">Select products to change their status or delete them together.</span>}
    </div>

    <div className="am-desk overflow-x-auto">
      <table className="am-products w-full min-w-[940px] text-sm">
        <thead className="bg-bg-2">
          <tr className="text-left text-ink-soft">
            <th scope="col" className="w-10 p-3">
              <input ref={all} type="checkbox" aria-label="Select all products on this page" checked={allChecked} disabled={!selectable.length}
                onChange={() => setSelected(allChecked ? new Set() : new Set(selectable))} className="h-4 w-4 accent-[color:var(--color-brand)]" />
            </th>
            <th scope="col" className="p-3 font-medium">Product</th>
            <th scope="col" className="p-3 font-medium">Category</th>
            <th scope="col" className="p-3 font-medium">File type</th>
            <th scope="col" className="p-3 font-medium">Status</th>
            <th scope="col" className="p-3 font-medium">Added</th>
            <th scope="col" className="p-3 text-right font-medium">Orders</th>
            <th scope="col" className="p-3 text-right font-medium">Price</th>
            <th scope="col" className="p-3 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const edit = `/admin/products/${encodeURIComponent(r.slug)}`;
            const isSelected = selected.has(r.slug);
            return <tr key={r.slug} className={`border-t border-line ${isSelected ? "bg-brand/5" : "hover:bg-bg-2"}`}>
              <td className="p-3">
                <input type="checkbox" checked={isSelected} disabled={!r.editable} onChange={() => toggle(r.slug)} className="h-4 w-4 accent-[color:var(--color-brand)]"
                  aria-label={r.editable ? `Select ${r.title}` : `${r.title} is a developer submission; open it to change its status`} />
              </td>
              <td className="p-3">
                <div className="flex items-center gap-3">
                  <AdminThumb cover={r.cover} format={r.format} />
                  <div className="min-w-0">
                    <a href={edit} className="font-medium hover:underline">{r.title}</a>
                    <p className="break-all text-xs text-ink-soft">{r.slug}</p>
                  </div>
                </div>
              </td>
              <td className="p-3">{r.category ?? <span className="text-ink-soft">—</span>}</td>
              <td className="p-3">{r.format}</td>
              <td className="p-3"><StatusBadge status={r.status} />{r.trending && <span className="am-pill brand ml-1">Trending</span>}</td>
              <td className="whitespace-nowrap p-3">{r.added ? day(r.added) : <span className="text-ink-soft" title="Added before dates were recorded">—</span>}</td>
              <td className="p-3 text-right tabular-nums">{r.orders}</td>
              <td className="p-3 text-right tabular-nums">
                {r.salePrice ? <><span className="font-medium">{rupees(r.salePrice)}</span><br /><s className="text-xs text-ink-soft">{rupees(r.price)}</s></> : r.price > 0 ? rupees(r.price) : <span className="text-ink-soft">Not set</span>}
              </td>
              <td className="p-3">
                <div className="flex justify-end gap-1">
                  <a href={`/products/${encodeURIComponent(r.slug)}`} target="_blank" rel="noopener noreferrer" className="grid h-8 w-8 place-items-center rounded-1 text-ink-soft hover:bg-bg-3 hover:text-ink" title="View in store" aria-label={`View ${r.title} in store`}><ExternalLink size={16} aria-hidden="true" /></a>
                  <a href={edit} className="grid h-8 w-8 place-items-center rounded-1 text-ink-soft hover:bg-bg-3 hover:text-ink" title="Edit" aria-label={`Edit ${r.title}`}><Pencil size={16} aria-hidden="true" /></a>
                  <button type="button" disabled={!r.editable} onClick={() => setPending({ op: "delete", slugs: [r.slug] })} className="grid h-8 w-8 place-items-center rounded-1 text-danger hover:bg-danger/10 disabled:opacity-30"
                    title={r.editable ? "Delete" : "Developer submissions cannot be deleted"} aria-label={`Delete ${r.title}`}><Trash2 size={16} aria-hidden="true" /></button>
                </div>
              </td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>

    <dialog ref={dialog} onClose={() => setPending(null)} className="m-auto w-[min(92vw,440px)] rounded-xl border border-line bg-white p-0 text-ink backdrop:bg-ink/40" aria-labelledby="bulk-title">
      {pending && <form action="/api/admin/products" method="post" className="grid gap-4 p-6">
        <input type="hidden" name="action" value="bulk" />
        <input type="hidden" name="op" value={pending.op} />
        <input type="hidden" name="back" value={query} />
        {pending.slugs.map((slug) => <input key={slug} type="hidden" name="slugs" value={slug} />)}
        <h2 id="bulk-title" className="text-lg font-semibold">
          {isTrend(pending.op) ? `${TREND[pending.op]}: ${confirmText}?` : pending.op === "delete" ? `Delete ${confirmText}?` : `Set ${confirmText} to ${PRODUCT_STATUSES[pending.op]}?`}
        </h2>
        <p className="text-sm text-ink-soft">{isTrend(pending.op) ? (pending.op === "trending-add" ? "They show in the Trending row on the homepage. Hidden products stay hidden." : "They leave the Trending row; nothing else changes.") : pending.op === "delete"
          ? "This cannot be undone. Products with orders or wishlists are kept; set those to Hidden instead."
          : `${STATUS_CHOICES.find((c) => c.value === pending.op)?.hint}${pending.op === "on-sale" ? " A product without a price or file is left as it is." : ""}`}</p>
        {pending.op === "delete" && <label className="flex items-start gap-2 text-[15px]">
          <input type="checkbox" name="confirmed" required className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--color-brand)]" />I understand this is permanent.</label>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setPending(null)}>Cancel</button>
          <button type="submit" className="btn btn-primary" style={pending.op === "delete" ? { background: "var(--color-danger)" } : undefined}>
            {isTrend(pending.op) ? TREND[pending.op] : pending.op === "delete" ? "Delete" : `Set to ${PRODUCT_STATUSES[pending.op]}`}</button>
        </div>
      </form>}
    </dialog>
  </>;
}
