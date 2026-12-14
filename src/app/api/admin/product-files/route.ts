import { FILE_TYPE_LIST, PRODUCT_FILE_CONTENT_TYPES, normaliseFileType } from "@/lib/file-types";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { get, head } from "@vercel/blob";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/admin-auth";
import { checkOrigin } from "@/lib/reader-auth";
import { readLimitedBody } from "@/lib/submissions";
import { booksDocs, pathsBefore, releaseQuietly } from "@/lib/storage-admin";
import { fetchExternalFile, isExternalFileUrl } from "@/lib/file-hosts";
import { fileTypeFromName } from "@/lib/file-types";
import { ALREADY_ATTACHED, MAX_UPLOAD_BYTES, SaleError, recordBookCover, recordBookFile } from "@/lib/admin-sale";

export const runtime = "nodejs";
export const maxDuration = 60;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const reply = (error: string, status: number) => NextResponse.json({ error }, { status });

// Admin product files go browser -> private Blob directly (no 4.5 MB function body limit); "finalize" re-reads and checks them.
export async function POST(req: Request) {
  if (!checkOrigin(req)) return reply("Origin rejected.", 403);
  if (!(await isAdmin())) return reply("Admin sign-in required.", 401);
  try {
    const input = JSON.parse(new TextDecoder().decode(await readLimitedBody(req, 4000)));
    const slug = String(input?.slug ?? "");
    const kind = input?.kind;
    if (!SLUG.test(slug) || slug.length > 101 || (kind !== "pdf" && kind !== "cover")) return reply("Invalid upload request.", 400);
    const replace0 = input.replace === true;
    // A file already on any public https host: no Vercel Blob used. Its checksum is recorded now and checked on every download.
    if (input.action === "link" && kind === "pdf") {
      const url = String(input.url ?? "").trim();
      if (!isExternalFileUrl(url)) return reply("Paste a public https link to the file.", 400);
      const fileType = normaliseFileType(input.fileType) ?? fileTypeFromName(new URL(url).pathname);
      if (!fileType) return reply(`Choose a file type: ${FILE_TYPE_LIST}.`, 400);
      let fetched: Uint8Array;
      try { fetched = await fetchExternalFile(url, MAX_UPLOAD_BYTES); }
      catch (e) { return reply(`${e instanceof Error ? e.message : "The link could not be downloaded."} Check it downloads the file in a private browser window.`, 400); }
      const before = replace0 ? await pathsBefore(booksDocs([slug])) : [];
      const name = decodeURIComponent(new URL(url).pathname.split("/").pop() || "");
      await recordBookFile(sql, { slug, url, bytes: Buffer.from(fetched), pathname: url, fileType, name, replace: replace0 });
      if (before.length) await releaseQuietly(before);
      for (const path of ["/", "/admin/products", `/admin/products/${slug}`, `/products/${slug}`, "/search"]) revalidatePath(path);
      return NextResponse.json({ ok: true });
    }
    // A cover image already hosted elsewhere: checked once that it is a real image, then shown straight from that address.
    if (input.action === "link" && kind === "cover") {
      const url = String(input.url ?? "").trim();
      if (!isExternalFileUrl(url)) return reply("Paste a public https link to the image.", 400);
      let fetched: Uint8Array;
      try { fetched = await fetchExternalFile(url, MAX_UPLOAD_BYTES); }
      catch (e) { return reply(`${e instanceof Error ? e.message : "The link could not be downloaded."} Check it opens the image itself in a private browser window.`, 400); }
      try {
        const image = await sharp(Buffer.from(fetched), { limitInputPixels: 40000000, animated: false }).metadata();
        if (!image.width || !image.height || !["jpeg", "png", "webp", "avif", "gif"].includes(image.format ?? "")) throw new Error();
      } catch { return reply("That link is not a JPEG, PNG, WebP, AVIF or GIF image.", 400); }
      const book = await sql`select third_party, cover from books where slug=${slug}`;
      if (!book.length) return reply("Product not found.", 404);
      if (book[0].third_party) return reply("Developer submissions change images through their submission.", 409);
      if (book[0].cover && !replace0) return reply(ALREADY_ATTACHED.cover, 409);
      const before = replace0 ? await pathsBefore(booksDocs([slug])) : [];
      await sql`with changed as (
        update books set cover=${url}, facts=coalesce(facts, '{}'::jsonb) - '_cover_blob'
        where slug=${slug} and not coalesce(third_party, false) returning slug
      ) insert into events(order_id,type,payload) select null,'admin.book.cover_linked',jsonb_build_object('slug',slug,'url',${url}::text) from changed`;
      if (before.length) await releaseQuietly(before);
      for (const path of ["/", "/admin/products", `/admin/products/${slug}`, `/products/${slug}`, "/search"]) revalidatePath(path);
      return NextResponse.json({ ok: true });
    }
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) return reply("File storage is not set up yet. Connect a private Vercel Blob store to this project.", 503);
    const replace = input.replace === true;
    if (input.action === "ticket") {
      const book = await sql`select third_party, file_url, cover from books where slug=${slug}`;
      if (!book.length) return reply("Product not found.", 404);
      if (book[0].third_party) return reply("Developer submissions change files through their submission.", 409);
      // Checked before any bytes are sent, and again when the upload is saved.
      if (!replace && (kind === "pdf" ? book[0].file_url : book[0].cover)) return reply(ALREADY_ATTACHED[kind as "pdf" | "cover"], 409);
      const pathname = `admin/books/${slug}/${randomUUID()}-${kind}`;
      const clientToken = await generateClientTokenFromReadWriteToken({ token, pathname,
        allowedContentTypes: kind === "cover" ? ["image/jpeg", "image/png", "image/webp"] : PRODUCT_FILE_CONTENT_TYPES,
        maximumSizeInBytes: MAX_UPLOAD_BYTES, validUntil: Date.now() + 10 * 60 * 1000, addRandomSuffix: false, allowOverwrite: false });
      return NextResponse.json({ pathname, token: clientToken }, { headers: { "Cache-Control": "no-store" } });
    }
    if (input.action !== "finalize") return reply("Invalid upload action.", 400);
    const pathname = String(input.pathname ?? "");
    if (!new RegExp(`^admin/books/${slug}/[0-9a-f-]{36}-${kind}$`).test(pathname)) return reply("Invalid upload path.", 400);
    const fileType = kind === "pdf" ? normaliseFileType(input.fileType) : null;
    if (kind === "pdf" && !fileType) return reply(`Choose a file type: ${FILE_TYPE_LIST}.`, 400);
    const metadata = await head(pathname);
    if (metadata.size <= 0 || metadata.size > MAX_UPLOAD_BYTES) return reply("Files can be at most 5 MB.", 413);
    const result = await get(pathname, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) return reply("Uploaded file not found.", 404);
    const chunks: Uint8Array[] = [];
    let size = 0;
    const stream = result.stream.getReader();
    try {
      for (;;) {
        const { done, value } = await stream.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_UPLOAD_BYTES) { await stream.cancel(); return reply("Files can be at most 5 MB.", 413); }
        chunks.push(value);
      }
    } finally { stream.releaseLock(); }
    const bytes = Buffer.concat(chunks);
    // The files this upload replaces: removed once the new one is saved, unless an order still uses them.
    const before = replace ? await pathsBefore(booksDocs([slug])) : [];
    if (kind === "pdf") await recordBookFile(sql, { slug, url: metadata.url, bytes, pathname, fileType, name: typeof input.name === "string" ? input.name : "", replace });
    else {
      try {
        const image = await sharp(bytes, { limitInputPixels: 40000000, animated: false }).metadata();
        if (!image.width || !image.height || image.width > 12000 || image.height > 12000) throw new SaleError("The cover image size is not supported.");
      } catch (error) { throw error instanceof SaleError ? error : new SaleError("The cover image could not be read."); }
      await recordBookCover(sql, { slug, bytes, pathname, replace });
    }
    if (before.length) await releaseQuietly(before.filter((p) => p !== pathname));
    for (const path of ["/", "/admin/products", `/admin/products/${slug}`, `/products/${slug}`, "/search"]) revalidatePath(path);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof SaleError) return reply(error.message, error.status);
    if (error instanceof SyntaxError) return reply("Invalid upload request.", 400);
    console.error("[admin upload] failed");
    return reply("The upload could not be saved. Try again.", 503);
  }
}
