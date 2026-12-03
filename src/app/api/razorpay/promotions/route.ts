import { NextResponse } from "next/server";
import { promotionsFor, readAsk } from "@/lib/razorpay-promotions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const handle = async (req: Request) => {
  try { return NextResponse.json({ promotions: await promotionsFor(await readAsk(req)) }, { headers: { "cache-control": "no-store" } }); }
  catch { return NextResponse.json({ promotions: [] }, { status: 200 }); }
};
export { handle as GET, handle as POST };
