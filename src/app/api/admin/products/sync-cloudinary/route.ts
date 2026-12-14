import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import {
  buildCloudinaryLookup,
  CLOUDINARY_URLS,
  isLegacyBlobCover,
  matchCloudinaryUrl,
  optimizeCloudinaryUrl,
} from "@/lib/cloudinary-assets";
import { isExternalFileUrl } from "@/lib/file-hosts";

export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Sign in required." }, { status: 401 });

  let body: { urls?: unknown; overwriteExisting?: unknown } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    body = {};
  }

  const customUrls = Array.isArray(body.urls)
    ? body.urls.filter((u): u is string => typeof u === "string" && isExternalFileUrl(u.trim()))
    : [];
  const overwriteExisting = Boolean(body.overwriteExisting);
  const lookup = buildCloudinaryLookup(customUrls.length ? customUrls : CLOUDINARY_URLS);

  const books = (await sql`select slug, title, cover from books`) as {
    slug: string;
    title: string;
    cover: string | null;
  }[];

  let updatedProducts = 0;
  let skippedProducts = 0;

  for (const book of books) {
    const matched = matchCloudinaryUrl(book.title, lookup) ?? matchCloudinaryUrl(book.slug, lookup);
    if (!matched) {
      // Optimize existing Cloudinary URLs if any already live on the product row
      if (book.cover && book.cover.startsWith("https://res.cloudinary.com/")) {
        const optimized = optimizeCloudinaryUrl(book.cover);
        if (optimized !== book.cover) {
          await sql`update books set cover = ${optimized} where slug = ${book.slug}`;
          updatedProducts++;
          continue;
        }
      }
      skippedProducts++;
      continue;
    }

    if (!overwriteExisting && !isLegacyBlobCover(book.cover) && book.cover === matched) {
      skippedProducts++;
      continue;
    }

    if (overwriteExisting || isLegacyBlobCover(book.cover)) {
      await sql`update books set cover = ${matched} where slug = ${book.slug}`;
      updatedProducts++;
    } else {
      skippedProducts++;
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
    skippedProducts,
    updatedModules,
    sourceCount: lookup.size,
  });
}
