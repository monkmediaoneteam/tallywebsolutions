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
