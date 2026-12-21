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

/** A GST number: 2-digit state code, 10-character PAN, entity digit, Z and a check character. Empty is fine. */
export const isGstin = (v: string) => /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(v);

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

/** A product's own supply type (Admin > Products > Supply type), or null to use the store's. Stored as facts._gst_mode. */
export function productGstMode(facts: Record<string, unknown> | null | undefined): GstSupplyMode | null {
  const raw = facts?._gst_mode;
  return raw === "inter" || raw === "intra" ? raw : null;
}

/** Tax rows for an order or cart total: CGST and SGST for intra-state, IGST for inter-state, all three when an order mixes both. */
export function gstTaxRows(t: { tax: number; gst_rate?: number | string | null; gst_mode?: string | null; cgst?: number | null; sgst?: number | null; igst?: number | null }): { label: string; amount: number }[] {
  if (!t.tax) return [];
  const rate = Number(t.gst_rate ?? 0);
  const igst = t.igst ?? 0, cgst = t.cgst ?? 0, sgst = t.sgst ?? 0;
  if (igst > 0 && cgst + sgst > 0) return [{ label: "CGST", amount: cgst }, { label: "SGST", amount: sgst }, { label: "IGST", amount: igst }];
  if (t.gst_mode === "inter") return [{ label: `IGST${rate > 0 ? ` (${formatGstRate(rate)})` : ""}`, amount: igst || t.tax }];
  const c = cgst > 0 ? cgst : Math.floor(t.tax / 2);
  const half = rate > 0 ? ` (${formatGstRate(rate / 2)})` : "";
  return [{ label: `CGST${half}`, amount: c }, { label: `SGST${half}`, amount: sgst > 0 ? sgst : t.tax - c }];
}

export type GstRateGroup = { ratePercent: number; mode: GstSupplyMode; taxablePaise: number; gstAmount: number };
export type GstLinesBreakdown = GstBreakdown & {
  /** Tax per rate. ratePercent above is that rate when every line shares it, and 0 when rates are mixed. */
  rates: GstRateGroup[];
  /** Each line's rate, by slug, for the order snapshot. */
  lineRates: Record<string, number>;
};

/** GST for a cart whose products may have different rates and supply types: tax is worked out per rate and type, then added up.
 *  A line without its own mode uses the store mode passed in. */
export function calculateGstForLines(lines: { slug: string; taxablePaise: number; ratePercent: number; mode?: GstSupplyMode | null }[], mode: GstSupplyMode = "intra"): GstLinesBreakdown {
  const groups = new Map<string, { ratePercent: number; mode: GstSupplyMode; taxablePaise: number }>();
  const lineRates: Record<string, number> = {};
  for (const l of lines) {
    const rate = Number.isFinite(l.ratePercent) && l.ratePercent > 0 && l.ratePercent <= 100 ? Math.round(l.ratePercent * 100) / 100 : 0;
    const lineMode = l.mode ?? mode;
    lineRates[l.slug] = rate;
    const taxable = Number.isSafeInteger(l.taxablePaise) && l.taxablePaise > 0 ? l.taxablePaise : 0;
    const key = `${rate}|${lineMode}`;
    const g = groups.get(key) ?? { ratePercent: rate, mode: lineMode, taxablePaise: 0 };
    g.taxablePaise += taxable; groups.set(key, g);
  }
  const rates = [...groups.values()].sort((a, b) => b.ratePercent - a.ratePercent || a.mode.localeCompare(b.mode))
    .map((g) => ({ ...g, gstAmount: Math.round((g.taxablePaise * g.ratePercent) / 100) }));
  const taxablePaise = rates.reduce((s, r) => s + r.taxablePaise, 0);
  const gstAmount = rates.reduce((s, r) => s + r.gstAmount, 0);
  const charged = rates.filter((r) => r.taxablePaise > 0);
  const ratePercent = charged.length === 1 ? charged[0].ratePercent : 0;
  let cgst = 0, sgst = 0, igst = 0;
  for (const r of rates) {
    if (r.mode === "inter") igst += r.gstAmount;
    else { const c = Math.floor(r.gstAmount / 2); cgst += c; sgst += r.gstAmount - c; }
  }
  // The order's mode is inter-state only when every taxed line is; a mix keeps CGST, SGST and IGST side by side.
  const overall: GstSupplyMode = charged.length && charged.every((r) => r.mode === "inter") ? "inter" : charged.length ? "intra" : mode;
  return { ratePercent, mode: overall, taxablePaise, gstAmount, cgst, sgst, igst, total: taxablePaise + gstAmount, rates, lineRates };
}
