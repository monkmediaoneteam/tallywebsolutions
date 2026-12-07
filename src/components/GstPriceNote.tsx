"use client";

import { useCart } from "./CartProvider";
import { calculateGst, formatGstRate } from "@/lib/gst";
import { rupees } from "@/lib/money";

export default function GstPriceNote({ price }: { price: number }) {
  let rate = 0;
  try {
    rate = useCart()?.gstRate ?? 0;
  } catch {
    rate = 0;
  }
  if (!rate || rate <= 0 || !Number.isSafeInteger(price) || price <= 0) return null;
  const { total } = calculateGst(price, rate);
  return <span className="price-gst">+ {formatGstRate(rate)} GST ({rupees(total)} incl. GST)</span>;
}
