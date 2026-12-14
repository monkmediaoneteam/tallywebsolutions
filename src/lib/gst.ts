/** Dynamic GST calculation helpers. All money values are integer paise. */

export type GstSupplyMode = "intra" | "inter";

export type GstConfig = {
  ratePercent: number;
  mode: GstSupplyMode;
  gstin: string;
  sellerState: string;
};

export type GstBreakdown = {
  ratePercent: number;
  mode: GstSupplyMode;
  taxablePaise: number;
  gstAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
};

export const DEFAULT_GST_CONFIG: GstConfig = {
  ratePercent: 18,
  mode: "intra",
  gstin: "",
  sellerState: "",
};

/** Parse and clamp a user/admin-supplied GST config safely. Falls back to DEFAULT_GST_CONFIG when unset. */
export function parseGstConfig(raw: unknown): GstConfig {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_GST_CONFIG };
  const obj = raw as Record<string, unknown>;
  const rateRaw = Number(obj.ratePercent);
  const ratePercent = Number.isFinite(rateRaw) && rateRaw >= 0 && rateRaw <= 100
    ? Math.round(rateRaw * 100) / 100
    : 0;
  const mode: GstSupplyMode = obj.mode === "inter" ? "inter" : "intra";
  const gstin = typeof obj.gstin === "string" ? obj.gstin.trim().toUpperCase().slice(0, 20) : "";
  const sellerState = typeof obj.sellerState === "string" ? obj.sellerState.trim().slice(0, 60) : "";
  return { ratePercent, mode, gstin, sellerState };
}

/** Calculate GST in integer paise from taxable amount (paise), percentage (0..100), and supply mode. */
export function calculateGst(taxablePaise: number, ratePercent: number, mode: GstSupplyMode = "intra"): GstBreakdown {
  const safeTaxable = Number.isSafeInteger(taxablePaise) && taxablePaise > 0 ? taxablePaise : 0;
  const safeRate = Number.isFinite(ratePercent) && ratePercent > 0 && ratePercent <= 100
    ? Math.round(ratePercent * 100) / 100
    : 0;

  const gstAmount = Math.round((safeTaxable * safeRate) / 100);
  if (mode === "inter") {
    return {
      ratePercent: safeRate,
      mode,
      taxablePaise: safeTaxable,
      gstAmount,
      cgst: 0,
      sgst: 0,
      igst: gstAmount,
      total: safeTaxable + gstAmount,
    };
  }

  const cgst = Math.floor(gstAmount / 2);
  const sgst = gstAmount - cgst;
  return {
    ratePercent: safeRate,
    mode,
    taxablePaise: safeTaxable,
    gstAmount,
    cgst,
    sgst,
    igst: 0,
    total: safeTaxable + gstAmount,
  };
}

/** Format a GST percentage cleanly (e.g. 18 -> "18%", 9 -> "9%", 8.5 -> "8.5%"). */
export function formatGstRate(ratePercent: number): string {
  const rounded = Math.round(ratePercent * 100) / 100;
  return `${rounded}%`;
}

/** A product's own GST rate (Admin > Products > GST rate), or null to use the store rate. Stored as facts._gst_rate. */
export function productGstRate(facts: Record<string, unknown> | null | undefined): number | null {
  const raw = facts?._gst_rate;
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 100) / 100 : null;
}

export type GstRateGroup = { ratePercent: number; taxablePaise: number; gstAmount: number };
export type GstLinesBreakdown = GstBreakdown & {
  /** Tax per rate. ratePercent above is that rate when every line shares it, and 0 when rates are mixed. */
  rates: GstRateGroup[];
  /** Each line's rate, by slug, for the order snapshot. */
  lineRates: Record<string, number>;
};

/** GST for a cart whose products may have different rates: tax is worked out per rate, then added up. */
export function calculateGstForLines(lines: { slug: string; taxablePaise: number; ratePercent: number }[], mode: GstSupplyMode = "intra"): GstLinesBreakdown {
  const groups = new Map<number, number>();
  const lineRates: Record<string, number> = {};
  for (const l of lines) {
    const rate = Number.isFinite(l.ratePercent) && l.ratePercent > 0 && l.ratePercent <= 100 ? Math.round(l.ratePercent * 100) / 100 : 0;
    lineRates[l.slug] = rate;
    const taxable = Number.isSafeInteger(l.taxablePaise) && l.taxablePaise > 0 ? l.taxablePaise : 0;
    groups.set(rate, (groups.get(rate) ?? 0) + taxable);
  }
  const rates = [...groups.entries()].sort((a, b) => b[0] - a[0])
    .map(([ratePercent, taxablePaise]) => ({ ratePercent, taxablePaise, gstAmount: Math.round((taxablePaise * ratePercent) / 100) }));
  const taxablePaise = rates.reduce((s, r) => s + r.taxablePaise, 0);
  const gstAmount = rates.reduce((s, r) => s + r.gstAmount, 0);
  const charged = rates.filter((r) => r.taxablePaise > 0);
  const ratePercent = charged.length === 1 ? charged[0].ratePercent : 0;
  const cgst = mode === "inter" ? 0 : Math.floor(gstAmount / 2);
  return { ratePercent, mode, taxablePaise, gstAmount, cgst, sgst: mode === "inter" ? 0 : gstAmount - cgst, igst: mode === "inter" ? gstAmount : 0,
    total: taxablePaise + gstAmount, rates, lineRates };
}
