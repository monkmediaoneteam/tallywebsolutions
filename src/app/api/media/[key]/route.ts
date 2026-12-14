import { get } from "@vercel/blob";
import sharp from "sharp";
import { MEDIA_KEY, MEDIA_PREFIX } from "@/lib/media";
import { COVER_WIDTHS } from "@/lib/cover-widths";

export const runtime = "nodejs";

// Serves admin-uploaded images. Keys are content-addressed and never overwritten, so responses are cached for good.
// s-maxage / CDN-Cache-Control make Vercel's CDN keep them: without it every page view re-read the image from Blob
// through this function, billing Blob data transfer and origin transfer on each view.
const CACHE = { "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable", "CDN-Cache-Control": "public, max-age=31536000, immutable" };
export async function GET(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!MEDIA_KEY.test(key) || !process.env.BLOB_READ_WRITE_TOKEN) return new Response("Not found", { status: 404 });
  const w = new URL(req.url).searchParams.get("w");
  const width = w === null ? null : Number(w);
  if (width !== null && !COVER_WIDTHS.includes(width)) return new Response("Not found", { status: 404 });
  const result = await get(`${MEDIA_PREFIX}${key}`, { access: "private" }).catch(() => null);
  if (!result || result.statusCode !== 200) return new Response("Not found", { status: 404 });
  if (width === null) return new Response(result.stream, { headers: { ...CACHE, "Content-Type": result.blob.contentType || "image/jpeg", "X-Content-Type-Options": "nosniff" } });
  const original = Buffer.from(await new Response(result.stream).arrayBuffer());
  const resized = await sharp(original).resize({ width, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  return new Response(new Uint8Array(resized), { headers: { ...CACHE, "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff" } });
}
