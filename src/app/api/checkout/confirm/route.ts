import { NextResponse } from "next/server";
import { sql, type Order } from "@/lib/db";
import { verifyCheckoutSignature } from "@/lib/razorpay";
import { fulfilOrder } from "@/lib/fulfil";
import { canAccessOrder, checkOrigin } from "@/lib/reader-auth";

export const runtime = "nodejs";
const reply = (error: string, status: number) => NextResponse.json({ error }, { status });

// Called by the Razorpay popup's success handler. The signature proves the popup result; fulfilOrder then confirms the
// payment with Razorpay itself before granting anything. If this call never arrives, the order page and the webhook settle it.
export async function POST(req: Request) {
  if (!checkOrigin(req)) return reply("Invalid origin.", 403);
  let body: Record<string, unknown>;
  try { const text = await req.text(); if (text.length > 2048) throw new Error(); body = JSON.parse(text); } catch { return reply("Bad request.", 400); }
  const { orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = body ?? {};
  if (typeof orderId !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(orderId) || typeof paymentId !== "string" || !/^pay_[A-Za-z0-9]+$/.test(paymentId))
    return reply("Bad request.", 400);
  try {
    const rows = await sql`select * from orders where id = ${orderId}` as Order[];
    const order = rows[0];
    if (!order || !await canAccessOrder(order)) return reply("Order not found.", 404);
    const ref = order.razorpay_order_id;
    if (!ref?.startsWith("order_") || !verifyCheckoutSignature(ref, paymentId, signature)) return reply("Payment could not be verified.", 400);
    await fulfilOrder(ref, paymentId);
    return NextResponse.json({ orderId });
  } catch {
    console.error("[checkout-confirm] settlement deferred");
    return NextResponse.json({ orderId, pending: true }, { status: 202 });
  }
}
