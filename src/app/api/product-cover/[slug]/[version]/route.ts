import { get } from "@vercel/blob";
import sharp from "sharp";
import { sql } from "@/lib/db";
import { COVER_WIDTHS } from "@/lib/cover-widths";
import { matchCloudinaryUrl, optimizeCloudinaryUrl } from "@/lib/cloudinary-assets";

export const runtime = "nodejs";

// Serves covers uploaded from admin (covers saved before the rename still say /api/book-cover; next.config rewrites those here). The URL carries a content version, so it can be cached for good.
// ?w= returns a WebP resized here, so pages do not depend on Vercel's image optimiser (its plan quota ran out and it answered 402, leaving blank covers).
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; version: string }> }) {
  const { slug, version } = await params;
  if (!/^[a-z0-9-]{1,101}$/.test(slug) || !/^[a-f0-9]{12}$/.test(version)) return new Response("Not found", { status: 404 });
  const w = new URL(req.url).searchParams.get("w");
  const width = w === null ? null : Number(w);
  if (width !== null && !COVER_WIDTHS.includes(width)) return new Response("Not found", { status: 404 });
  const rows = await sql`select title, facts->>'_cover_blob' as pathname from books where slug=${slug} and cover in (${`/api/product-cover/${slug}/${version}`}, ${`/api/book-cover/${slug}/${version}`})` as { title: string; pathname: string | null }[];
  const row = rows[0];
  if (row) {
    const cloudinary = matchCloudinaryUrl(row.title) ?? matchCloudinaryUrl(slug);
    if (cloudinary) {
      return Response.redirect(optimizeCloudinaryUrl(cloudinary, width ?? undefined), 307);
    }
  }
  const pathname = row?.pathname;
  if (!pathname || !process.env.BLOB_READ_WRITE_TOKEN) return new Response("Not found", { status: 404 });
  const result = await get(pathname, { access: "private" });
  if (!result || result.statusCode !== 200) return new Response("Not found", { status: 404 });
  // Cached by browsers and by Vercel's CDN (s-maxage), so each size is made once per version.
  const cache = "public, max-age=31536000, s-maxage=31536000, immutable";
  const cdn = { "CDN-Cache-Control": "public, max-age=31536000, immutable" };
  if (width === null) return new Response(result.stream, { headers: {
    ...cdn, "Content-Type": result.blob.contentType || "image/jpeg", "Cache-Control": cache, "X-Content-Type-Options": "nosniff",
  } });
  const original = Buffer.from(await new Response(result.stream).arrayBuffer());
  const resized = await sharp(original).resize({ width, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  return new Response(new Uint8Array(resized), { headers: { ...cdn, "Content-Type": "image/webp", "Cache-Control": cache, "X-Content-Type-Options": "nosniff" } });
}
