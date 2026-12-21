"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { AlertCircle, Check, X } from "lucide-react";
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

export type BundleMap = Record<string, { title: string; items: string[] }>;

type Cart = { slugs: string[]; ready: boolean; error: string; gstRate: number; add: (slug: string, options?: { quiet?: boolean }) => void; remove: (slug: string) => void;
  coveredByBundle: (slug: string) => string | null; notice: string; clearNotice: () => void;
  drawerOpen: boolean; openDrawer: () => void; closeDrawer: () => void; lastAdded: string | null };
const CartContext = createContext<Cart | null>(null);

export default function CartProvider({ children, bundles = {}, gstRate = 0 }: { children: React.ReactNode; bundles?: BundleMap; gstRate?: number }) {
  const [slugs, setSlugs] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingBundle, setPendingBundle] = useState<{ slug: string; title: string; overlapping: string[]; quiet?: boolean } | null>(null);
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
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4200);
    return () => clearTimeout(timer);
  }, [notice]);
  function update(next: string[]) {
    setSlugs(next);
    try { localStorage.setItem(CART_KEY, JSON.stringify(next)); setError(""); }
    catch { setError("Your browser cannot save this cart. Keep this page open to retain your selection."); }
  }
  function coveredByBundle(slug: string): string | null {
    for (const activeSlug of slugs) {
      const b = bundles[activeSlug];
      if (b && b.items.includes(slug)) return b.title;
    }
    return null;
  }
  function confirmPendingBundle() {
    if (!pendingBundle) return;
    const { slug, overlapping, quiet } = pendingBundle;
    const base = slugs.filter((s) => !overlapping.includes(s));
    update(parseCart(JSON.stringify([...base, slug])));
    setLastAdded(slug);
    setPendingBundle(null);
    if (!quiet) setDrawerOpen(true);
  }
  return <CartContext.Provider value={{ slugs, ready, error, gstRate, notice, clearNotice: () => setNotice(""), coveredByBundle,
    add: (slug, options) => {
      const parentTitle = coveredByBundle(slug);
      if (parentTitle) {
        setNotice(`This product is already in "${parentTitle}" bundle.`);
        return;
      }
      const bundle = bundles[slug];
      if (bundle) {
        const overlapping = slugs.filter((s) => bundle.items.includes(s));
        if (overlapping.length > 0) {
          setPendingBundle({ slug, title: bundle.title, overlapping, quiet: options?.quiet });
          return;
        }
      }
      update(parseCart(JSON.stringify([...slugs, slug])));
      setLastAdded(slug);
      if (!options?.quiet) setDrawerOpen(true);
    },
    remove: (slug) => update(slugs.filter((item) => item !== slug)),
    drawerOpen, openDrawer: () => setDrawerOpen(true), closeDrawer: () => setDrawerOpen(false), lastAdded,
  }}>
    {children}
    {notice && <div className="bunch-toast" role="alert" aria-live="assertive">
      <AlertCircle size={18} aria-hidden="true" />
      <span>{notice}</span>
      <button type="button" className="bunch-toast-close" onClick={() => setNotice("")} aria-label="Dismiss message"><X size={16} aria-hidden="true" /></button>
    </div>}
    {pendingBundle && <div className="bunch-confirm-backdrop" role="dialog" aria-modal="true" aria-labelledby="bunch-confirm-title">
      <div className="bunch-confirm-card">
        <div className="bunch-confirm-head">
          <span className="bunch-confirm-icon" aria-hidden="true"><AlertCircle size={20} /></span>
          <div>
            <h3 id="bunch-confirm-title">Keep &ldquo;{pendingBundle.title}&rdquo; bundle?</h3>
            <p>You already selected {pendingBundle.overlapping.length === 1 ? "a product" : `${pendingBundle.overlapping.length} products`} from this bundle. Click right (&check;) to keep the bundle instead, or cancel to keep your current selection.</p>
          </div>
        </div>
        <div className="bunch-confirm-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setPendingBundle(null)}><X size={16} aria-hidden="true" /> Cancel</button>
          <button type="button" className="btn btn-primary" onClick={confirmPendingBundle}><Check size={16} aria-hidden="true" /> Keep bundle</button>
        </div>
      </div>
    </div>}
  </CartContext.Provider>;
}

export function useOptionalCart() {
  return useContext(CartContext);
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("Cart controls require CartProvider.");
  return cart;
}
