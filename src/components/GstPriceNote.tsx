"use client";

import { useCart } from "./CartProvider";
import { calculateGst, formatGstRate } from "@/lib/gst";
import { rupees } from "@/lib/money";

// rate: the product's own GST % when it has one; otherwise the store rate from the cart.
export default function GstPriceNote({ price, rate: own = null }: { price: number; rate?: number | null }) {
  let store = 0;
  try {
    store = useCart()?.gstRate ?? 0;
  } catch {
    store = 0;
  }
  const rate = own ?? store;
  if (!rate || rate <= 0 || !Number.isSafeInteger(price) || price <= 0) return null;
  const { total } = calculateGst(price, rate);
  return <span className="price-gst">+ {formatGstRate(rate)} GST ({rupees(total)} incl. GST)</span>;
}
