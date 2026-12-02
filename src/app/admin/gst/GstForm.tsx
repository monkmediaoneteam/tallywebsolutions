"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Percent, Receipt } from "lucide-react";
import { calculateGst, formatGstRate, type GstConfig, type GstSupplyMode } from "@/lib/gst";
import { rupees } from "@/lib/money";

const PRESETS = [0, 5, 12, 16, 17, 18, 28];

export default function GstForm({ initial }: { initial: GstConfig }) {
  const router = useRouter();
  const [ratePercent, setRatePercent] = useState<string>(String(initial.ratePercent));
  const [mode, setMode] = useState<GstSupplyMode>(initial.mode);
  const [gstin, setGstin] = useState(initial.gstin);
  const [sellerState, setSellerState] = useState(initial.sellerState);
  const [samplePrice, setSamplePrice] = useState<string>("1000");
  const [sampleQty, setSampleQty] = useState<string>("1");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const numericRate = Math.min(100, Math.max(0, Number(ratePercent) || 0));
  const unitPaise = Math.max(0, Math.round((Number(samplePrice) || 0) * 100));
  const qty = Math.max(1, Math.floor(Number(sampleQty) || 1));
  const preview = calculateGst(unitPaise * qty, numericRate, mode);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/gst", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ratePercent: numericRate, mode, gstin, sellerState }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ ok: false, text: data.error || "Could not save GST settings." });
      } else {
        setStatus({ ok: true, text: `Saved ${formatGstRate(numericRate)} GST (${mode === "inter" ? "IGST" : "CGST + SGST"}).` });
        router.refresh();
      }
    } catch {
      setStatus({ ok: false, text: "Network error while saving GST settings." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <form onSubmit={save} className="rounded-xl border border-line bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand/10 text-brand">
            <Percent size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold">GST Configuration</h2>
            <p className="text-sm text-ink-soft">Applies automatically to cart, checkout, and all new invoices.</p>
          </div>
        </div>

        <div className="grid gap-5">
          <div>
            <label className="field-label" htmlFor="gst-rate">GST Percentage (%)</label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                id="gst-rate"
                name="ratePercent"
                type="number"
                min={0}
                max={100}
                step="0.01"
                required
                className="field-input max-w-[160px]"
                value={ratePercent}
                onChange={(e) => setRatePercent(e.target.value)}
              />
              <div className="flex flex-wrap gap-2" role="group" aria-label="Common GST rates">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setRatePercent(String(p))}
                    className={`chip ${Number(ratePercent) === p ? "border-brand bg-brand text-white" : ""}`}
                    aria-pressed={Number(ratePercent) === p}
                  >
                    {p}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <span className="field-label">Default Supply / Tax Type</span>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition ${mode === "intra" ? "border-brand bg-brand/5" : "border-line"}`}>
                <input type="radio" name="mode" value="intra" checked={mode === "intra"} onChange={() => setMode("intra")} className="mt-1" />
                <span>
                  <strong className="block text-sm font-semibold">Intra-state (CGST + SGST)</strong>
                  <span className="text-xs text-ink-soft">Splits {formatGstRate(numericRate)} equally into {formatGstRate(numericRate / 2)} CGST + {formatGstRate(numericRate / 2)} SGST</span>
                </span>
              </label>
              <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition ${mode === "inter" ? "border-brand bg-brand/5" : "border-line"}`}>
                <input type="radio" name="mode" value="inter" checked={mode === "inter"} onChange={() => setMode("inter")} className="mt-1" />
                <span>
                  <strong className="block text-sm font-semibold">Inter-state (IGST)</strong>
                  <span className="text-xs text-ink-soft">Applies full {formatGstRate(numericRate)} as IGST</span>
                </span>
              </label>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="gst-seller-state">Seller State (optional)</label>
              <input
                id="gst-seller-state"
                name="sellerState"
                type="text"
                maxLength={60}
                placeholder="e.g. Gujarat"
                className="field-input"
                value={sellerState}
                onChange={(e) => setSellerState(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="gst-gstin">Business GSTIN (optional)</label>
              <input
                id="gst-gstin"
                name="gstin"
                type="text"
                maxLength={20}
                placeholder="e.g. 24AAAAA0000A1Z5"
                className="field-input uppercase"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
              />
            </div>
          </div>

          {status && (
            <p className={`rounded-lg border px-4 py-2.5 text-sm ${status.ok ? "border-brand/30 bg-brand/5 text-brand" : "border-danger/30 bg-danger/10 text-danger"}`} role="status">
              {status.text}
            </p>
          )}

          <div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Check size={17} aria-hidden="true" />
              {busy ? "Saving..." : "Save GST Settings"}
            </button>
          </div>
        </div>
      </form>

      <aside className="rounded-xl border border-line bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand/10 text-brand">
            <Receipt size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold">Live Invoice Preview</h2>
            <p className="text-sm text-ink-soft">Test any price and quantity with the current GST rate.</p>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="preview-price">Product Price (₹)</label>
            <input
              id="preview-price"
              type="number"
              min={0}
              step="1"
              className="field-input"
              value={samplePrice}
              onChange={(e) => setSamplePrice(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="preview-qty">Quantity</label>
            <input
              id="preview-qty"
              type="number"
              min={1}
              step="1"
              className="field-input"
              value={sampleQty}
              onChange={(e) => setSampleQty(e.target.value)}
            />
          </div>
        </div>

        <dl className="grid gap-2.5 rounded-xl border border-line bg-bg-2 p-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-soft">Subtotal ({qty} × {rupees(unitPaise)})</dt>
            <dd className="font-mono font-medium">{rupees(preview.taxablePaise)}</dd>
          </div>
          {mode === "intra" ? (
            <>
              <div className="flex justify-between">
                <dt className="text-ink-soft">CGST ({formatGstRate(preview.ratePercent / 2)})</dt>
                <dd className="font-mono">{rupees(preview.cgst)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-soft">SGST ({formatGstRate(preview.ratePercent / 2)})</dt>
                <dd className="font-mono">{rupees(preview.sgst)}</dd>
              </div>
            </>
          ) : (
            <div className="flex justify-between">
              <dt className="text-ink-soft">IGST ({formatGstRate(preview.ratePercent)})</dt>
              <dd className="font-mono">{rupees(preview.igst)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-line pt-2.5">
            <dt className="text-ink-soft">Total GST ({formatGstRate(preview.ratePercent)})</dt>
            <dd className="font-mono font-medium text-brand">{rupees(preview.gstAmount)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-2.5 text-base font-semibold text-ink">
            <dt>Final Invoice Amount</dt>
            <dd className="font-mono text-brand">{rupees(preview.total)}</dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}
