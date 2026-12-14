"use client";

import { useState } from "react";
import { BadgePercent, TicketPercent, X } from "lucide-react";
import type { PricedCartWithGst } from "./usePricing";
import { formatGstRate } from "@/lib/gst";
import { rupees } from "@/lib/money";

/** Subtotal, each applied offer, GST breakdown, the coupon box and the total: the same numbers checkout charges. */
export default function PricingSummary({ pricing, coupon, setCoupon, fallback, subtotal = true }: {
  pricing: PricedCartWithGst | null; coupon: string; setCoupon: (code: string) => void; fallback: string; subtotal?: boolean;
}) {
  const gst = pricing?.gst;
  const showSubtotal = subtotal && pricing && (pricing.discount > 0 || (gst && gst.gstAmount > 0));
  return <>
    {showSubtotal && <div className="summary-line"><span>Subtotal</span><span>{rupees(pricing.subtotal)}</span></div>}
    {pricing && pricing.discount > 0 && pricing.applied.map((a) => <div className="summary-line applied-offer" key={a.id}><span><BadgePercent size={15} aria-hidden="true" />{a.code ? `Code ${a.code}` : a.name}</span><span>−{rupees(a.saving)}</span></div>)}
    {gst && gst.gstAmount > 0 && !gst.ratePercent && gst.rates?.length ? gst.rates.filter((r) => r.gstAmount > 0).map((r) => r.mode === "inter"
      ? <div className="summary-line" key={`${r.ratePercent}-${r.mode}`}><span>IGST ({formatGstRate(r.ratePercent)})</span><span>{rupees(r.gstAmount)}</span></div>
      : <div className="summary-line" key={`${r.ratePercent}-${r.mode}`}><span>CGST + SGST ({formatGstRate(r.ratePercent / 2)} + {formatGstRate(r.ratePercent / 2)})</span><span>{rupees(r.gstAmount)}</span></div>)
    : gst && gst.gstAmount > 0 && (gst.igst > 0 && gst.cgst + gst.sgst > 0 ? <>
      <div className="summary-line"><span>CGST + SGST</span><span>{rupees(gst.cgst + gst.sgst)}</span></div>
      <div className="summary-line"><span>IGST</span><span>{rupees(gst.igst)}</span></div>
    </> : gst.mode === "inter" ? (
      <div className="summary-line"><span>IGST ({formatGstRate(gst.ratePercent)})</span><span>{rupees(gst.igst)}</span></div>
    ) : <>
      <div className="summary-line"><span>CGST ({formatGstRate(gst.ratePercent / 2)})</span><span>{rupees(gst.cgst)}</span></div>
      <div className="summary-line"><span>SGST ({formatGstRate(gst.ratePercent / 2)})</span><span>{rupees(gst.sgst)}</span></div>
    </>)}
    {pricing && <CouponBox coupon={coupon} setCoupon={setCoupon} result={pricing.coupon} />}
    <div className="summary-line summary-total"><span>Total</span><span>{pricing ? rupees(pricing.total) : fallback}</span></div>
    {pricing && pricing.discount > 0 && <p className="you-save">You save {rupees(pricing.discount)}</p>}
  </>;
}

export function CouponBox({ coupon, setCoupon, result }: { coupon: string; setCoupon: (code: string) => void; result: PricedCartWithGst["coupon"] }) {
  const [draft, setDraft] = useState(coupon);
  if (coupon && result?.ok) return <p className="coupon-applied"><TicketPercent size={15} aria-hidden="true" />Code {result.code} applied
    <button type="button" className="icon-plain" aria-label="Remove code" onClick={() => { setCoupon(""); setDraft(""); }}><X size={15} aria-hidden="true" /></button></p>;
  return <form className="coupon-box" onSubmit={(e) => { e.preventDefault(); setCoupon(draft.trim()); }}>
    <label className="sr-only" htmlFor="coupon-code">Coupon code</label>
    <input id="coupon-code" className="field-input" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Coupon code" maxLength={40} autoCapitalize="characters" />
    <button className="btn btn-ghost" type="submit" disabled={!draft.trim()}>Apply</button>
    {coupon && result && !result.ok && <p className="small text-danger" role="alert">{result.message}</p>}
  </form>;
}
