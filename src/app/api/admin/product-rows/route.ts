import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin-auth";
import { checkOrigin } from "@/lib/reader-auth";
import { sql } from "@/lib/db";
import { readSiteSetting, saveSiteSetting } from "@/lib/site-settings";
import { ROW_LIMIT, isRowKey, parseProductRows } from "@/lib/product-rows";

export const runtime = "nodejs";
const back = (req: Request, to: string) => NextResponse.redirect(new URL(to, req.url), 303);

// Saves one homepage product row: Automatic, or Hand-picked with its products in order.
export async function POST(req: Request) {
  if (!checkOrigin(req)) return NextResponse.json({ error: "Origin rejected." }, { status: 403 });
  if (!(await isAdmin())) return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  const form = await req.formData();
  const row = form.get("row"), mode = form.get("mode") === "picked" || row === "trending" ? "picked" : "auto";
  const edit = `/admin/platform/collections?row=${encodeURIComponent(String(row ?? ""))}`;
  const fail = (why: string) => back(req, `${edit}&error=${encodeURIComponent(why)}`);
  if (!isRowKey(row)) return fail("That row does not exist.");
  const slugs = [...new Set(form.getAll("book_slugs").map(String))];
  if (slugs.length > ROW_LIMIT) return fail(`Choose at most ${ROW_LIMIT} products.`);
  try {
    const stored = await readSiteSetting("product_rows");
    if (stored.missing) return fail("The site settings table is missing. Apply migration 013-site-settings.sql first.");
    const known = slugs.length ? (await sql`select slug from books where slug = any(${slugs}::text[])` as { slug: string }[]).map((r) => r.slug) : [];
    const kept = slugs.filter((s) => known.includes(s));
    const rows = parseProductRows(stored.value);
    const title = String(form.get("title") ?? "").trim(), tagline = String(form.get("tagline") ?? "").trim();
    if (!title || title.length > 60) return fail("Give the row a name of up to 60 characters.");
    if (tagline.length > 120) return fail("Keep the line under the name to 120 characters.");
    rows[row] = { mode, slugs: mode === "picked" ? kept : rows[row].slugs, title, tagline };
    await saveSiteSetting("product_rows", rows);
    // Trending is also the product's own tick box, so both always agree.
    if (row === "trending") await sql`update books set facts = case when slug = any(${kept}::text[])
        then coalesce(facts,'{}'::jsonb) || '{"_trending":"true"}'::jsonb else coalesce(facts,'{}'::jsonb) - '_trending' end
      where slug = any(${kept}::text[]) or facts ? '_trending'`;
    revalidatePath("/"); revalidatePath("/search");
    return back(req, `${edit}&saved=1`);
  } catch (error) {
    console.error("Product row save failed", error);
    return fail("Could not save. Reload and try again.");
  }
}
