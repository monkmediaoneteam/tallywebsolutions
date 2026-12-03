import { NextResponse } from "next/server";
import { applyFor, readAsk } from "@/lib/razorpay-promotions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const handle = async (req: Request) => {
  try { return NextResponse.json(await applyFor(await readAsk(req)), { headers: { "cache-control": "no-store" } }); }
  catch { return NextResponse.json({ failure_code: "INVALID_PROMOTION", failure_reason: "This code could not be checked. Please try again." }); }
};
export { handle as GET, handle as POST };
