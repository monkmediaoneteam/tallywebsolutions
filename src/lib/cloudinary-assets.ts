// Cloudinary asset registry, URL optimizer (f_auto, q_auto), and title/slug matcher
// used to replace Vercel Blob /api/product-cover URLs and keep bandwidth minimal.

export const CLOUDINARY_URLS: readonly string[] = [
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796910297/Tally_Security_Access_Control_Pack.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796910296/Smart_Automation_Productivity_Bundle.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796910294/Error-Proof_Compliance_Control_Pack.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796910294/Professional_Reports_Invoice_Printing_Toolkit.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796910293/Audit_Trail_Logs_Approval_Suite.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796910438/QR_Code_on_Invoice_for_Payment.webp",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905788/footer_uper.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905786/Extract_PAN_from_GSTIN.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905784/Envelope_Printing_Module.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905783/eInvoice_Voucher_Auto_Locked.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905782/Disable_on_Account.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905781/Disable_Delete_and_Cancel_Command.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905779/Detailed_P_L_and_Balance_Sheet.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905778/Delete_All_Unused_Ledgers_Inventory_Masters.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905776/Default_Godown_in_Vouchers.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905775/Credit_Control_based_on_Days.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905774/Cost_Centre_wise_Profit_Loss.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905772/Cost_Centre_Filter_Button_for_P_L.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905771/Cheque_No._Tracking.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905770/Bulk_Backup_in_Tally.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905768/Backup_Restore_Security.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905767/Auto-Save_Reference_Number_for_Transactions.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905765/Auto_Stock_Journal_from_Sales_Voucher_Entry_with_BOM_Consumption.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905764/Auto_Receipt_Voucher_on_Sales.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905762/Auto_Narration_Suggestion_Module.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905761/Audit_Trail_with_Stock_Items.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905761/Auto_Email_Facility_Module.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905761/alll_product_under.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905760/Advanced_Address_Book.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796965772/Voucher_Approval_Module.webp",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905356/Voucher_Type_Security.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905355/Voucher_Alteration_Log.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905355/Voucher_Alteration_Log.ltd.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796910439/Vendor_Approval_Module.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905355/User_Configured_Backup.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905355/User_Activity_Tracking_and_Logging_System.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905354/Task_Reminder.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905354/Tally_Locking_Period.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905354/Stop_Transaction_without_Narration.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905353/Stop_Cash_Transaction_above_Rs._10_000.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905353/Stock_Items_Lock.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905352/Stock_Item_Alteration_Log.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905352/Recycle_Bin_for_Restoring_Deleted_Vouchers.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905350/Print_Description_in_Place_of_Product_Ledger_Name.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905350/Negative_Stock_Control.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905350/Negative_Cash_Control.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905350/Multi_Colour_Gridlines.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905349/Monthwise_Expenses_Summary.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905349/Minimum_and_Maximum_Rates.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905349/Lock_Opening_Balances.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905348/Ledger_Level_Security_Control.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905348/Ledger_Alteration_Log.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905348/HSN_SAC_Code_with_GST_Rate_in_Invoice.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905347/HERO1.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905346/hero.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905345/GST_Vouchers_Period_Freeze.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905345/Group_Security_Control.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905345/Godown_Security_Module.png",
  "https://res.cloudinary.com/fygg6vaj/image/upload/v1796905345/Find_Party_Name_from_GSTIN.png",
];

const CLOUDINARY_UPLOAD_RE = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/;
const CLOUDINARY_RAW_RE = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/raw\/upload\/)(.*)$/;

export const CLOUDINARY_FILE_URLS: readonly string[] = [
  "https://res.cloudinary.com/fygg6vaj/raw/upload/v1796975351/Auto_Email_Facility_Module.tdl",
];

export function isCloudinaryFileUrl(value: string | null | undefined): boolean {
  return typeof value === "string" && CLOUDINARY_RAW_RE.test(value.trim());
}

/** Injects `f_auto,q_auto` (and optional `w_<width>,c_limit`) into Cloudinary image URLs without duplicating transforms. */
export function optimizeCloudinaryUrl(url: string, width?: number): string {
  const trimmed = url.trim();
  const m = trimmed.match(CLOUDINARY_UPLOAD_RE);
  if (!m) return trimmed;
  const [, prefix, rest] = m;
  // Already has a transformation segment before v<digits>/ or filename
  const firstSegment = rest.split("/")[0] ?? "";
  const hasTransform = !/^v\d+$/.test(firstSegment) && /\b(f_|q_|w_|c_)/.test(firstSegment.replace(/,/g, " "));
  if (hasTransform) {
    if (!width || /(?:^|,)w_\d+/.test(firstSegment)) return trimmed;
    return `${prefix}${firstSegment},w_${width},c_limit/${rest.slice(firstSegment.length + 1)}`;
  }
  const transform = width ? `f_auto,q_auto,w_${width},c_limit` : "f_auto,q_auto";
  return `${prefix}${transform}/${rest}`;
}

/** Normalizes a product title, slug, or Cloudinary filename into a comparable alphanumeric key. */
export function normalizeAssetKey(input: string, dropStopWords = false): string {
  const spaced = input
    .trim()
    .replace(/\.[a-z0-9]{2,4}$/i, "")
    .replace(/\.ltd$/i, "")
    .replace(/&/g, dropStopWords ? " " : " and ")
    .replace(/\bp[_\s/]+l\b/gi, " p l ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const cleaned = dropStopWords ? spaced.replace(/\band\b/g, " ") : spaced;
  return cleaned.replace(/\s+/g, "");
}

function filenameFromUrl(url: string): string {
  const clean = url.trim().split("?")[0] ?? "";
  return clean.slice(clean.lastIndexOf("/") + 1);
}

/** Builds a lookup map from normalized key -> optimized Cloudinary URL. */
export function buildCloudinaryLookup(urls: readonly string[] = CLOUDINARY_URLS): Map<string, string> {
  const map = new Map<string, string>();
  for (const raw of urls) {
    const url = raw.trim();
    if (!CLOUDINARY_UPLOAD_RE.test(url)) continue;
    const filename = filenameFromUrl(url);
    const key = normalizeAssetKey(filename);
    const looseKey = normalizeAssetKey(filename, true);
    const optimized = optimizeCloudinaryUrl(url);
    if (key && (!map.has(key) || !/\.ltd\./i.test(url))) {
      map.set(key, optimized);
    }
    if (looseKey && !map.has(looseKey)) {
      map.set(looseKey, optimized);
    }
  }
  return map;
}

/** Builds a lookup map from normalized key -> Cloudinary raw file URL (.tdl, .zip, .pdf). */
export function buildCloudinaryFileLookup(urls: readonly string[] = CLOUDINARY_FILE_URLS): Map<string, string> {
  const map = new Map<string, string>();
  for (const raw of urls) {
    const url = raw.trim();
    if (!CLOUDINARY_RAW_RE.test(url)) continue;
    const filename = filenameFromUrl(url);
    const key = normalizeAssetKey(filename);
    const looseKey = normalizeAssetKey(filename, true);
    if (key && !map.has(key)) map.set(key, url);
    if (looseKey && !map.has(looseKey)) map.set(looseKey, url);
  }
  return map;
}

const DEFAULT_LOOKUP = buildCloudinaryLookup();
const DEFAULT_FILE_LOOKUP = buildCloudinaryFileLookup();

const ALIAS_KEYS: Record<string, string> = {
  "detailedprofitandlossandbalancesheet": "detailedplandbalancesheet",
  "costcentrefilterbuttonforprofitandloss": "costcentrefilterbuttonforpl",
  "costcentrefilterbuttonforpandl": "costcentrefilterbuttonforpl",
  "costcentrewisepandl": "costcentrewisepandl",
};

/** Finds a matching optimized Cloudinary URL for a given product title or slug. */
export function matchCloudinaryUrl(titleOrSlug: string, lookup: Map<string, string> = DEFAULT_LOOKUP): string | null {
  const raw = titleOrSlug.trim();
  if (!raw) return null;
  const key = normalizeAssetKey(raw);
  const direct = lookup.get(key);
  if (direct) return direct;
  const looseKey = normalizeAssetKey(raw, true);
  if (looseKey && lookup.has(looseKey)) return lookup.get(looseKey) ?? null;
  const alias = ALIAS_KEYS[key] ?? ALIAS_KEYS[looseKey];
  if (alias && lookup.has(alias)) return lookup.get(alias) ?? null;
  // Also try stripping trailing numeric suffix on slugs like "-2"
  const stripped = normalizeAssetKey(raw.replace(/-\d+$/, ""), true);
  if (stripped && lookup.has(stripped)) return lookup.get(stripped) ?? null;
  return null;
}

export function matchCloudinaryFileUrl(titleOrSlug: string, lookup: Map<string, string> = DEFAULT_FILE_LOOKUP): string | null {
  return matchCloudinaryUrl(titleOrSlug, lookup);
}

export function isLegacyBlobCover(cover: string | null | undefined): boolean {
  if (!cover) return true;
  const s = cover.trim();
  if (!s) return true;
  return /^\/api\/(product|book)-cover\//.test(s) || /^\/api\/media\//.test(s) || s.includes(".blob.vercel-storage.com");
}

/**
 * Resolves a product cover URL:
 * - Optimizes existing Cloudinary URLs
 * - Replaces missing or Vercel Blob (/api/product-cover/..., /api/media/...) covers with matching Cloudinary URLs
 */
export function resolveProductCover(cover: string | null | undefined, title: string, slug: string): string | null {
  if (cover && CLOUDINARY_UPLOAD_RE.test(cover.trim())) {
    return optimizeCloudinaryUrl(cover);
  }
  if (isLegacyBlobCover(cover)) {
    return matchCloudinaryUrl(title) ?? matchCloudinaryUrl(slug) ?? (cover ?? null);
  }
  return cover ?? null;
}
