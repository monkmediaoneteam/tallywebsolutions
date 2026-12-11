import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import {
  buildCloudinaryFileLookup,
  buildCloudinaryLookup,
  CLOUDINARY_FILE_URLS,
  CLOUDINARY_URLS,
  isCloudinaryFileUrl,
  isLegacyBlobCover,
  matchCloudinaryFileUrl,
  matchCloudinaryUrl,
  optimizeCloudinaryUrl,
} from "@/lib/cloudinary-assets";

const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const formatSize = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`);

export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Sign in required." }, { status: 401 });

  let body: { urls?: unknown; overwriteExisting?: unknown } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    body = {};
  }

  const allCustom = Array.isArray(body.urls)
    ? body.urls.filter((u): u is string => typeof u === "string" && u.trim().startsWith("https://res.cloudinary.com/"))
    : [];
  const customImages = allCustom.filter((u) => !isCloudinaryFileUrl(u));
  const customFiles = allCustom.filter((u) => isCloudinaryFileUrl(u));
  const overwriteExisting = Boolean(body.overwriteExisting);
  const lookup = buildCloudinaryLookup(customImages.length ? customImages : CLOUDINARY_URLS);
  const fileLookup = buildCloudinaryFileLookup(customFiles.length ? customFiles : CLOUDINARY_FILE_URLS);

  const books = (await sql`select slug, title, cover, file_url, price_inr, third_party from books`) as {
    slug: string;
    title: string;
    cover: string | null;
    file_url: string | null;
    price_inr: number;
    third_party: boolean | null;
  }[];

  let updatedProducts = 0;
  let updatedFiles = 0;
  let putOnSaleCount = 0;
  let skippedProducts = 0;

  for (const book of books) {
    const matched = matchCloudinaryUrl(book.title, lookup) ?? matchCloudinaryUrl(book.slug, lookup);
    if (matched && (overwriteExisting || isLegacyBlobCover(book.cover))) {
      await sql`update books set cover = ${matched} where slug = ${book.slug}`;
      updatedProducts++;
    } else if (book.cover && book.cover.startsWith("https://res.cloudinary.com/")) {
      const optimized = optimizeCloudinaryUrl(book.cover);
      if (optimized !== book.cover) {
        await sql`update books set cover = ${optimized} where slug = ${book.slug}`;
        updatedProducts++;
      } else {
        skippedProducts++;
      }
    } else {
      skippedProducts++;
    }

    const matchedFile = matchCloudinaryFileUrl(book.title, fileLookup) ?? matchCloudinaryFileUrl(book.slug, fileLookup);
    if (matchedFile && (overwriteExisting || !book.file_url || book.file_url !== matchedFile)) {
      try {
        const res = await fetch(matchedFile, { cache: "no-store", signal: AbortSignal.timeout(20000) });
        if (res.ok) {
          const bytes = Buffer.from(await res.arrayBuffer());
          if (bytes.length > 0) {
            const sha = sha256(bytes);
            const size = formatSize(bytes.length);
            const fileName = matchedFile.split("/").pop()?.split("?")[0] ?? `${book.slug}.tdl`;
            const ext = (fileName.split(".").pop() ?? "TDL").toUpperCase();
            const canSell = !book.third_party && book.price_inr > 0;
            await sql`update books set
              file_url = ${matchedFile},
              file_sha256 = ${sha},
              file_format = ${ext},
              file_size = ${size},
              facts = coalesce(facts, '{}'::jsonb) || jsonb_build_object('_file_name', ${fileName}::text, '_file_type', ${ext}::text),
              scan_status = ${canSell ? "clean" : "pending"},
              release_approved = ${canSell}
              where slug = ${book.slug}`;
            updatedFiles++;
            if (canSell) putOnSaleCount++;
          }
        }
      } catch {
        // Ignore transient fetch errors during bulk sync
      }
    }
  }

  // Also sync any matching banner/hero modules (e.g. hero, hero1, footer_uper, alll_product_under)
  let updatedModules = 0;
  try {
    const modules = (await sql`select id, slug, title, image_url from content_modules where kind in ('hero', 'banner')`) as {
      id: string;
      slug: string;
      title: string | null;
      image_url: string | null;
    }[];
    for (const mod of modules) {
      const matched =
        matchCloudinaryUrl(mod.slug, lookup) ?? (mod.title ? matchCloudinaryUrl(mod.title, lookup) : null);
      if (!matched) continue;
      if (overwriteExisting || isLegacyBlobCover(mod.image_url)) {
        await sql`update content_modules set image_url = ${matched} where id = ${mod.id}`;
        updatedModules++;
      }
    }
  } catch {
    // content_modules may not exist in minimal setups
  }

  // Also sync any matching bundle collections (content_collections)
  try {
    const collections = (await sql`select slug, title, image_url from content_collections`) as {
      slug: string;
      title: string;
      image_url: string | null;
    }[];
    for (const col of collections) {
      const matched = matchCloudinaryUrl(col.title, lookup) ?? matchCloudinaryUrl(col.slug, lookup);
      if (!matched) continue;
      if (overwriteExisting || isLegacyBlobCover(col.image_url)) {
        await sql`update content_collections set image_url = ${matched} where slug = ${col.slug}`;
        updatedModules++;
      }
    }
  } catch {
    // content_collections may not exist in minimal setups
  }

  revalidatePath("/");
  revalidatePath("/bundles");
  revalidatePath("/admin/products");
  revalidatePath("/admin/banners");

  return Response.json({
    ok: true,
    updatedProducts,
    updatedFiles,
    putOnSaleCount,
    skippedProducts,
    updatedModules,
    sourceCount: lookup.size + fileLookup.size,
  });
}
