"use client";

import { useEffect, useState } from "react";
import type { PricedCart } from "@/lib/offers";
import type { GstBreakdown, GstSupplyMode } from "@/lib/gst";

export type PricedCartWithGst = PricedCart & { gst?: GstBreakdown };

const COUPON_KEY = "ayurveda-book-store-coupon";

/** The coupon typed in the bag, remembered for checkout in this tab. */
export function useCoupon(): [string, (code: string) => void] {
  const [coupon, setCoupon] = useState("");
  useEffect(() => { try { setCoupon(sessionStorage.getItem(COUPON_KEY) || ""); } catch { /* storage can be unavailable */ } }, []);
  return [coupon, (code: string) => {
    setCoupon(code);
    try { if (code) sessionStorage.setItem(COUPON_KEY, code); else sessionStorage.removeItem(COUPON_KEY); } catch { /* keep in memory */ }
  }];
}

/** Server pricing (offers, coupon and GST applied) for the bag; checkout must charge exactly this total. */
export function usePricing(slugs: string[], coupon: string, gstMode?: GstSupplyMode) {
  const [state, setState] = useState<{ pricing: PricedCartWithGst | null; loading: boolean; failed: boolean }>({ pricing: null, loading: true, failed: false });
  const key = JSON.stringify([slugs, coupon, gstMode ?? ""]);
  useEffect(() => {
    if (!slugs.length) { setState({ pricing: null, loading: false, failed: false }); return; }
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    fetch("/api/cart/summary", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slugs, coupon: coupon || undefined, gstMode }) })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { pricing: PricedCartWithGst | null }) => { if (live) setState({ pricing: d.pricing, loading: false, failed: false }); })
      .catch(() => { if (live) setState({ pricing: null, loading: false, failed: true }); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { ...state, setPricing: (pricing: PricedCartWithGst) => setState({ pricing, loading: false, failed: false }) };
}
