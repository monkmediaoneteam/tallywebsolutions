"use client";

import { Check, ShoppingBag } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useCart } from "./CartProvider";
import { flyToBag } from "./motion/fly";

export default function AddToCart({ slug, title, enabled, saleable, saveable, comingSoon = false, variant = "card" }: { slug: string; title: string; enabled: boolean; saleable: boolean; saveable: boolean; comingSoon?: boolean; variant?: "card" | "page" }) {
  const cart = useCart();
  const reduced = useReducedMotion();
  const added = cart.slugs.includes(slug);
  const inBundle = cart.ready ? (cart.coveredByBundle?.(slug) ?? null) : null;
  const full = cart.slugs.length >= 20;
  const canSave = !comingSoon && (saleable || (!enabled && saveable));
  const label = comingSoon ? "Coming soon" : inBundle ? "Included in bunch" : !canSave ? "Unavailable" : full ? "Cart is full" : enabled ? "Add to cart" : "Save for later";
  return <div className="cart-control" data-in-bundle={inBundle ? "true" : undefined}>
    {added && !comingSoon ? <button type="button" className="btn btn-ghost card-add" onClick={() => cart.openDrawer?.()}><Check size={17} aria-hidden="true" /> In your cart</button>
      : <motion.button className={`btn ${inBundle ? "btn-ghost" : "btn-primary"} card-add`} type="button" disabled={comingSoon || !cart.ready || (!inBundle && (!canSave || full))}
        whileTap={{ scale: reduced ? 1 : .96 }} transition={{ duration: .12 }}
        onClick={(e) => {
          if (comingSoon) return;
          if (!inBundle) flyToBag(e?.currentTarget?.closest("[data-book-card], [data-book-page]"));
          cart.add(slug);
        }} aria-label={`${label}: ${title}`}>
        <ShoppingBag size={17} aria-hidden="true" />{label}
      </motion.button>}
    <span className="sr-only" role="status">{added ? `${title} is in your cart.` : ""}</span>
    {cart.error && <p className="small text-danger" role="alert">{cart.error}</p>}
  </div>;
}
