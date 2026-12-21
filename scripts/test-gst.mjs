import assert from "node:assert/strict";
import { load } from "./test-commerce.mjs";

const { calculateGst, parseGstConfig, formatGstRate, isGstin } = load("src/lib/gst.ts");

// 18% intra-state on ₹1,000 (100000 paise) -> ₹180 GST (₹90 CGST + ₹90 SGST), ₹1,180 total
const g18 = calculateGst(100000, 18, "intra");
assert.equal(g18.gstAmount, 18000);
assert.equal(g18.cgst, 9000);
assert.equal(g18.sgst, 9000);
assert.equal(g18.igst, 0);
assert.equal(g18.total, 118000);

// 17% intra-state on ₹1,000 -> ₹170 GST (₹85 CGST + ₹85 SGST), ₹1,170 total
const g17 = calculateGst(100000, 17, "intra");
assert.equal(g17.gstAmount, 17000);
assert.equal(g17.cgst, 8500);
assert.equal(g17.sgst, 8500);
assert.equal(g17.igst, 0);
assert.equal(g17.total, 117000);

// 17% inter-state on ₹1,000 -> ₹170 IGST, ₹1,170 total
const g17Inter = calculateGst(100000, 17, "inter");
assert.equal(g17Inter.gstAmount, 17000);
assert.equal(g17Inter.cgst, 0);
assert.equal(g17Inter.sgst, 0);
assert.equal(g17Inter.igst, 17000);
assert.equal(g17Inter.total, 117000);

// Odd-paisa split invariant: cgst + sgst === gstAmount
const gOdd = calculateGst(19900, 5, "intra");
assert.equal(gOdd.cgst + gOdd.sgst, gOdd.gstAmount);

// Config parsing & clamping
const cfg = parseGstConfig({ ratePercent: 16.5, mode: "inter", gstin: " 24aaaaa0000a1z5 ", sellerState: " Gujarat " });
assert.equal(cfg.ratePercent, 16.5);
assert.equal(cfg.mode, "inter");
assert.equal(cfg.gstin, "24AAAAA0000A1Z5");
assert.ok(isGstin("24AAAAA0000A1Z5"));
for (const bad of ["NOTAGSTIN", "24AAAAA0000A1Z", "24AAAAA0000A1X5", "24aaaaa0000a1z5"]) assert.ok(!isGstin(bad), bad);
assert.equal(cfg.sellerState, "Gujarat");
assert.equal(parseGstConfig({ ratePercent: -5 }).ratePercent, 0);
assert.equal(parseGstConfig({ ratePercent: 250 }).ratePercent, 0);
assert.equal(formatGstRate(18), "18%");
assert.equal(formatGstRate(8.5), "8.5%");

console.log("GST checks passed: 18%/17% calculations, CGST+SGST split, IGST, odd-paisa invariant, config parsing.");
