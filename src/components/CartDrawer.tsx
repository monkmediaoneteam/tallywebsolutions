"use client";

import Link from "next/link";
import { Check, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { rupees } from "@/lib/money";
import { formatGstRate } from "@/lib/gst";
import { useCart } from "./CartProvider";
import Cover from "./Cover";

type Line = { slug: string; title: string; cover: string | null; authorship: string | null; price: number; regular: number; onSale: boolean; saleable: boolean };
type DrawerPricing = { discount: number; total: number; gst?: { ratePercent: number; gstAmount: number; total: number } };

export default function CartDrawer() {
  const cart = useCart();
  const dialog = useRef<HTMLDialogElement>(null);
  const [lines, setLines] = useState<Line[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [pricing, setPricing] = useState<DrawerPricing | null>(null);
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (cart.drawerOpen && !el.open) el.showModal();
    if (!cart.drawerOpen && el.open) el.close();
  }, [cart.drawerOpen]);
  useEffect(() => {
    if (!cart.drawerOpen) return;
    let live = true;
    setFailed(false);
    fetch("/api/cart/summary", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slugs: cart.slugs }) })
      .then((r) => r.ok ? r.json() : Promise.reject()).then((d: { books: Line[]; pricing: DrawerPricing | null }) => { if (live) { setLines(d.books); setPricing(d.pricing); } })
      .catch(() => { if (live) { setLines(null); setFailed(true); } });
    return () => { live = false; };
  }, [cart.drawerOpen, cart.slugs]);
  const added = lines?.find((l) => l.slug === cart.lastAdded);
  const payable = lines?.filter((l) => l.saleable) ?? [];
  const subtotal = payable.reduce((sum, l) => sum + l.price, 0);
  const discount = pricing?.discount ?? 0;
  const gst = pricing?.gst;
  const finalTotal = pricing?.total ?? (subtotal - discount);
  return <dialog ref={dialog} className="cart-drawer" aria-labelledby="drawer-title" onClose={cart.closeDrawer} onClick={(e) => { if (e.target === dialog.current) cart.closeDrawer(); }}>
    <div className="drawer-head"><h2 id="drawer-title">Your bag ({cart.slugs.length})</h2>
      <button type="button" className="round-btn" onClick={cart.closeDrawer} aria-label="Close bag"><X size={18} aria-hidden="true" /></button></div>
    {added && <p className="drawer-added" role="status"><Check size={16} aria-hidden="true" /> Added to bag: {added.title}</p>}
    {failed ? <p className="drawer-note">Prices unavailable right now. <Link href="/cart" onClick={cart.closeDrawer}>View bag</Link></p>
      : !lines ? <ul className="drawer-lines" aria-busy="true">{[0, 1].map((i) => <li key={i} className="skeleton-row"><span className="skeleton skeleton-cover" /><span className="skeleton skeleton-line" /></li>)}
          <li className="sr-only" role="status">Loading your bag</li></ul>
      : <ul className="drawer-lines">{lines.map((l) => <li key={l.slug}><span className="drawer-cover"><Cover src={l.cover} title={l.title} sizes="56px" /></span>
          <span className="drawer-text"><Link href={`/products/${encodeURIComponent(l.slug)}`} onClick={cart.closeDrawer}>{l.title}</Link>
            <span>{l.saleable ? <>{l.onSale && <s>{rupees(l.regular)}</s>} <strong>{rupees(l.price)}</strong></> : l.regular > 0 ? <><strong>{rupees(l.regular)}</strong> · Not yet on sale</> : "Not yet on sale"}</span></span>
          <button type="button" className="icon-plain" onClick={() => cart.remove(l.slug)} aria-label={`Remove ${l.title} from bag`}><Trash2 size={17} aria-hidden="true" /></button></li>)}</ul>}
    <div className="drawer-foot">
      {lines && payable.length > 0 && discount > 0 && <p className="drawer-offer"><span>Offers</span><span>−{rupees(discount)}</span></p>}
      {lines && payable.length > 0 && gst && gst.gstAmount > 0 && <p className="drawer-offer"><span>{gst.ratePercent ? `GST (${formatGstRate(gst.ratePercent)})` : "GST"}</span><span>{rupees(gst.gstAmount)}</span></p>}
      {lines && payable.length > 0 && <p className="drawer-subtotal"><span>{gst && gst.gstAmount > 0 ? "Final Pay" : discount > 0 ? "Total" : "Subtotal"}</span><strong>{rupees(finalTotal)}</strong></p>}
      <p className="drawer-note">{gst && gst.gstAmount > 0 ? "Includes GST. Confirmed at checkout." : "Final prices are confirmed at checkout."}</p>
      <div className="drawer-actions"><Link className="btn btn-outline" href="/cart" onClick={cart.closeDrawer}>View bag</Link>
        <Link className="btn btn-neel" href="/checkout" onClick={cart.closeDrawer}>Checkout</Link></div>
    </div>
  </dialog>;
}
