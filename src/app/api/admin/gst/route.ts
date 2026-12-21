import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin-auth";
import { checkOrigin } from "@/lib/reader-auth";
import { readSiteSetting, saveSiteSetting } from "@/lib/site-settings";
import { isGstin, parseGstConfig } from "@/lib/gst";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!checkOrigin(req)) return NextResponse.json({ error: "Origin rejected." }, { status: 403 });
  if (!(await isAdmin())) return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  const json = (req.headers.get("content-type") ?? "").includes("application/json");
  const reply = (ok: boolean, error = "", config?: ReturnType<typeof parseGstConfig>) =>
    json
      ? NextResponse.json(ok ? { ok: true, config, to: "/admin/gst?saved=1" } : { error }, { status: ok ? 200 : 400 })
      : NextResponse.redirect(new URL(ok ? "/admin/gst?saved=1" : `/admin/gst?error=${encodeURIComponent(error)}`, req.url), 303);
  try {
    const body: Record<string, unknown> = json
      ? await req.json()
      : Object.fromEntries([...(await req.formData()).entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
    if ((await readSiteSetting("gst")).missing) {
      return reply(false, "The site settings table is missing. Apply migration 013-site-settings.sql first.");
    }
    const rawRate = Number(body.ratePercent);
    if (!Number.isFinite(rawRate) || rawRate < 0 || rawRate > 100) {
      return reply(false, "Enter a valid GST percentage between 0 and 100.");
    }
    const config = parseGstConfig(body);
    if (config.gstin && !isGstin(config.gstin)) return reply(false, "That GSTIN is not valid. It has 15 characters, like 24ABCDE1234F1Z5.");
    await saveSiteSetting("gst", config);
    revalidatePath("/", "layout");
    revalidatePath("/cart");
    revalidatePath("/checkout");
    return reply(true, "", config);
  } catch (error) {
    console.error("GST settings update failed", error);
    return reply(false, "Could not save GST settings. Reload and try again.");
  }
}
