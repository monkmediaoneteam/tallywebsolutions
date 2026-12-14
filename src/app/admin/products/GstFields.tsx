"use client";

import { useState } from "react";

const PRESETS = ["0", "5", "12", "18", "28"];

// GST for one product: a rate (store rate, a standard slab or a custom figure) and a supply type
// (store default, intra-state CGST + SGST, or inter-state IGST). Blank means "use GST settings".
export default function GstFields({ rate, mode, storeRate, storeMode }: { rate: string; mode: string; storeRate: number; storeMode: "intra" | "inter" }) {
  const [choice, setChoice] = useState(rate === "" ? "" : PRESETS.includes(rate) ? rate : "custom");
  const [custom, setCustom] = useState(PRESETS.includes(rate) ? "" : rate);
  const [supply, setSupply] = useState(mode === "intra" || mode === "inter" ? mode : "");
  const input = "field-input mt-1";
  return <>
    <label className="text-sm">GST rate
      <select className={input} value={choice} onChange={(e) => setChoice(e.target.value)}>
        <option value="">Store rate ({storeRate}%)</option>
        {PRESETS.map((p) => <option key={p} value={p}>{p === "0" ? "0% (no GST)" : `${p}%`}</option>)}
        <option value="custom">Custom rate</option>
      </select>
      {choice === "custom" && <input className={input} inputMode="decimal" required placeholder="e.g. 3 or 0.25" value={custom}
        onChange={(e) => setCustom(e.target.value)} aria-label="Custom GST rate (%)" />}
      <input type="hidden" name="gst_rate" value={choice === "custom" ? custom : choice} />
    </label>
    <label className="text-sm">Supply type
      <select name="gst_mode" className={input} value={supply} onChange={(e) => setSupply(e.target.value)}>
        <option value="">Store default ({storeMode === "inter" ? "inter-state, IGST" : "intra-state, CGST + SGST"})</option>
        <option value="intra">Intra-state (CGST + SGST)</option>
        <option value="inter">Inter-state (IGST)</option>
      </select>
      <span className="mt-1 block text-xs text-ink-soft">Store defaults come from GST settings.</span>
    </label>
  </>;
}
