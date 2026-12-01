"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { computeTotals } from "@/lib/money";

export const CART_KEY = "ayurveda-book-store-cart";

export function cartTotals(books: { price_inr: number }[]) {
  try { return computeTotals(books.map((book) => book.price_inr)); }
  catch { return null; }
}

export function parseCart(value: string | null): string[] {
  try {
    const parsed: unknown = JSON.parse(value || "[]");
    return Array.isArray(parsed)
      ? [...new Set(parsed.filter((slug): slug is string => typeof slug === "string" && /^[a-z0-9][a-z0-9_-]{0,100}$/.test(slug)))].slice(0, 20)
      : [];
  } catch { return []; }
}

type Cart = { slugs: string[]; ready: boolean; error: string; add: (slug: string, options?: { quiet?: boolean }) => void; remove: (slug: string) => void;
  drawerOpen: boolean; openDrawer: () => void; closeDrawer: () => void; lastAdded: string | null };
const CartContext = createContext<Cart | null>(null);

export type BundleMap = { slug: string; title: string; items: string[] }[];

// What an add would overlap with: a single add-on that is already inside a bundle in the bag, or a bundle that holds add-ons already in the bag.
export function overlap(slugs: string[], bundles: BundleMap, slug: string) {
  const bundle = bundles.find((b) => b.slug === slug);
  if (bundle) { const have = bundle.items.filter((i) => slugs.includes(i)); return have.length ? { kind: "bundle-over-items" as const, bundle, items: have } : null; }
  const holding = bundles.find((b) => slugs.includes(b.slug) && b.items.includes(slug));
  return holding ? { kind: "item-in-bundle" as const, bundle: holding, items: [slug] } : null;
}

type Conflict = { slug: string; quiet?: boolean; found: NonNullable<ReturnType<typeof overlap>> };

export default function CartProvider({ children, bundles = [] }: { children: React.ReactNode; bundles?: BundleMap }) {
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [slugs, setSlugs] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  useEffect(() => {
    try { setSlugs(parseCart(localStorage.getItem(CART_KEY))); }
    catch { setError("Your browser cannot save this cart. Keep this page open to retain your selection."); }
    setReady(true);
    const sync = (event: StorageEvent) => {
      if (event.key === CART_KEY || event.key === null) setSlugs(parseCart(event.newValue));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function update(next: string[]) {
    setSlugs(next);
    try { localStorage.setItem(CART_KEY, JSON.stringify(next)); setError(""); }
    catch { setError("Your browser cannot save this cart. Keep this page open to retain your selection."); }
  }
  return <CartContext.Provider value={{ slugs, ready, error,
    add: (slug, options) => {
      const found = overlap(slugs, bundles, slug);
      if (found) { setConflict({ slug, quiet: options?.quiet, found }); return; }
      update(parseCart(JSON.stringify([...slugs, slug]))); setLastAdded(slug); if (!options?.quiet) setDrawerOpen(true);
    },
    remove: (slug) => update(slugs.filter((item) => item !== slug)),
    drawerOpen, openDrawer: () => setDrawerOpen(true), closeDrawer: () => setDrawerOpen(false), lastAdded,
  }}>{children}
    {conflict && <div className="conflict-backdrop" onClick={() => setConflict(null)}>
      <div className="conflict-dialog" role="alertdialog" aria-modal="true" aria-labelledby="conflict-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="conflict-title">{conflict.found.kind === "item-in-bundle" ? "Already in your bundle" : "Some of these are already in your bag"}</h2>
        <p>{conflict.found.kind === "item-in-bundle"
          ? `This add-on is already included in the bundle "${conflict.found.bundle.title}" in your bag. Adding it again would mean paying twice for the same file.`
          : `${conflict.found.items.length} of the ${conflict.found.bundle.items.length} add-ons in "${conflict.found.bundle.title}" are already in your bag as single add-ons.`}</p>
        <div className="conflict-actions">
          <button type="button" className="btn btn-primary" autoFocus onClick={() => {
            if (conflict.found.kind === "bundle-over-items") { const drop = conflict.found.items; update(parseCart(JSON.stringify([...slugs.filter((s) => !drop.includes(s)), conflict.slug]))); setLastAdded(conflict.slug); if (!conflict.quiet) setDrawerOpen(true); }
            setConflict(null); }}>{conflict.found.kind === "item-in-bundle" ? "Keep the bundle only" : "Use the bundle instead"}</button>
          <button type="button" className="btn btn-ghost" onClick={() => { update(parseCart(JSON.stringify([...slugs, conflict.slug]))); setLastAdded(conflict.slug); if (!conflict.quiet) setDrawerOpen(true); setConflict(null); }}>Add it anyway</button>
        </div></div></div>}
  </CartContext.Provider>;
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("Cart controls require CartProvider.");
  return cart;
}
