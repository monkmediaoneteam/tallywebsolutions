import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { checkOrigin } from "@/lib/reader-auth";
import { readLimitedForm } from "@/lib/submissions";
import { OrderActionError, runOrderAction } from "@/lib/order-actions";

export const runtime = "nodejs";

// One order action, then back to the page it was pressed on with what happened.
export async function POST(req: Request) {
  if (!checkOrigin(req)) return NextResponse.json({ error: "Not authorised." }, { status: 403 });
  if (!(await isAdmin())) return NextResponse.json({ error: "Not authorised." }, { status: 401 });
  let page = "/admin/orders";
  const back = (key: "notice" | "error", text: string) => NextResponse.redirect(new URL(`${page}?${new URLSearchParams({ [key]: text })}`, req.url), 303);
  try {
    const form = await readLimitedForm(req, 4000);
    const id = String(form.get("id") ?? "");
    page = form.get("from") === "delivery" ? "/admin/platform/delivery" : `/admin/orders/${encodeURIComponent(id)}`;
    return back("notice", await runOrderAction(id, String(form.get("action") ?? ""), {
      to: String(form.get("to") ?? ""), amount: String(form.get("amount") ?? ""), reason: String(form.get("reason") ?? ""),
    }));
  } catch (error) {
    if (error instanceof OrderActionError) return back("error", error.message);
    console.error("[admin orders] failed", error);
    return back("error", "That did not finish. Press Check payment with Razorpay to see where the order stands before trying again.");
  }
}
