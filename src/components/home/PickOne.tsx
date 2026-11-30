"use client";

import type { ReactNode } from "react";
import { useCart } from "../CartProvider";

// A bundle and the add-ons inside it are alternatives: once one side is in the bag, the other side fades and cannot be added.
// Remove the choice from the bag and both sides come back.
export default function PickOne({ self, bundle, items, children }: { self: string; bundle: string; items: string[]; children: ReactNode }) {
  const { slugs } = useCart();
  const bundleIn = slugs.includes(bundle), anyItemIn = items.some((s) => slugs.includes(s));
  const isBundle = self === bundle;
  const locked = isBundle ? anyItemIn && !bundleIn : bundleIn && !anyItemIn;
  return <div className="pick-one" data-self={isBundle ? "bundle" : "item"} data-locked={locked ? "true" : undefined} inert={locked || undefined}
    title={locked ? (isBundle ? "You picked single add-ons. Remove them from your bag to choose the bundle." : "Included in the bundle in your bag.") : undefined}>{children}{locked && !isBundle && <span className="pick-badge">In your bundle</span>}{locked && isBundle && <span className="pick-badge">Single add-ons chosen</span>}</div>;
}
