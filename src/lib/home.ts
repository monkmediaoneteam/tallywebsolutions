import type { PublicBook } from "@/components/book-data";
import type { ContentModule } from "./content";
import type { Category } from "./store-data";
import { contentUrl, publicModules } from "@/components/content-data";
import { newestFirst } from "./listing";
import { parseProductRows, rowBooks } from "./product-rows";
import { mergeSections, sectionKeyOf, type BannerSection, type Position } from "./banner-sections";

export type HomeInput = { books: PublicBook[]; categories: Category[]; modules: ContentModule[]; bestsellers: string[];
  authors: { id: string; name: string; photo_url: string | null }[]; now: Date; rowChoices?: unknown };
export type Banner = { id: string; title: string; body: string | null; subtitle: string | null; image: string | null; mobileImage: string | null; href: string | null; label: string | null; theme: string; placement: string; fit: "cover" | "contain" | null; focus: string | null };
export type Promo = { id: string; title: string; href: string | null; image: string | null; theme: string; size: "large" | "small"; books: PublicBook[] };
type RailKey = "trending" | "bestsellers" | "new" | "offers" | "soon";
export type Home = ReturnType<typeof buildHome>;
const str = (v: unknown) => (typeof v === "string" && v ? v : null);

export type PlacedSection = { section: BannerSection; banners: Banner[] };

function toBanner(m: ContentModule): Banner {
  return { id: m.id, title: m.title, body: m.body, subtitle: str(m.payload.subtitle), image: contentUrl(m.image_url), mobileImage: contentUrl(m.mobile_image_url),
    href: contentUrl(m.link_url), label: m.link_label, theme: str(m.payload.theme) ?? "yellow", placement: sectionKeyOf(m.payload.placement),
    fit: m.payload.fit === "contain" || m.payload.fit === "cover" ? m.payload.fit : null,
    focus: typeof m.payload.focus === "string" && /^[0-9.]+,[0-9.]+$/.test(m.payload.focus) ? m.payload.focus : null };
}

// Every switched-on banner section with its live banners (published, in their dates, with an image), in admin order,
// capped at the section's own maximum. Sections come from Admin > Banners > Sections (built-in defaults until edited).
export function bannerSections(modules: ContentModule[], now: Date = new Date()): PlacedSection[] {
  const live = publicModules(modules, now);
  const banners = live.filter((m) => m.type === "banner" || m.type === "hero").map(toBanner).filter((b) => b.image);
  return mergeSections(modules).filter((s) => s.enabled)
    .map((section) => ({ section, banners: banners.filter((b) => b.placement === section.key).slice(0, section.max) }));
}
export const sectionsAt = (placed: PlacedSection[], position: Position) => placed.filter((p) => p.section.position === position);

export function buildHome({ books, categories, modules, bestsellers, authors, now, rowChoices }: HomeInput) {
  const choice = parseProductRows(rowChoices);
  const live = publicModules(modules, now);
  const sections = bannerSections(modules, now);
  const promos: Promo[] = live.filter((m) => m.type === "promo").map((m) => {
    const size = m.payload.size === "large" ? "large" : "small";
    const category = str(m.payload.category_slug);
    return { id: m.id, title: m.title, href: contentUrl(m.link_url), image: contentUrl(m.image_url), theme: str(m.payload.theme) ?? "yellow", size,
      books: size === "large" && category ? books.filter((b) => b.category_slug === category && b.saleable).slice(0, 2) : [] };
  });
  const bySlug = new Map(books.map((b) => [b.slug, b]));
  // Each row is Automatic or Hand-picked (Admin > Bundles > Homepage product rows). A hand-picked row shows even with one product.
  const pick = (key: RailKey, auto: PublicBook[], fits?: (b: PublicBook) => boolean) => rowBooks(key, choice[key], books, auto, fits).slice(0, 12);
  const rails: { key: RailKey; title: string; tagline: string; href: string; books: PublicBook[]; picked: boolean }[] = [
    { key: "trending" as const, title: choice.trending.title, tagline: choice.trending.tagline, href: "/search?list=trending",
      books: pick("trending", []), picked: true },
    { key: "bestsellers" as const, title: choice.bestsellers.title, tagline: choice.bestsellers.tagline, href: "/search?list=bestsellers",
      books: pick("bestsellers", bestsellers.flatMap((slug) => bySlug.get(slug) ?? []), (b) => !b.comingSoon), picked: choice.bestsellers.mode === "picked" },
    { key: "new" as const, title: choice.new.title, tagline: choice.new.tagline, href: "/search?list=new",
      books: pick("new", newestFirst(books), (b) => !b.comingSoon), picked: choice.new.mode === "picked" },
    { key: "offers" as const, title: choice.offers.title, tagline: choice.offers.tagline, href: "/search?list=offers",
      books: pick("offers", books.filter((b) => b.onSale && b.saleable).sort((a, b) => b.saving - a.saving), (b) => b.onSale && b.saleable), picked: choice.offers.mode === "picked" },
    { key: "soon" as const, title: choice.soon.title, tagline: choice.soon.tagline, href: "/search?list=soon",
      books: pick("soon", books.filter((b) => b.comingSoon).sort((a, b) => String(a.release_date).localeCompare(String(b.release_date))), (b) => b.comingSoon), picked: choice.soon.mode === "picked" },
  ].filter((rail) => rail.books.length > 0);
  const inCategory = (slug: string) => books.filter((b) => b.category_slug === slug);
  const genreModule = live.find((m) => m.type === "genre-switcher");
  const genreSlugs = Array.isArray(genreModule?.payload.category_slugs) ? (genreModule.payload.category_slugs as string[])
    : categories.filter((c) => inCategory(c.slug).length >= 2).slice(0, 5).map((c) => c.slug);
  const genres = genreSlugs.flatMap((slug) => {
    const category = categories.find((c) => c.slug === slug);
    const items = inCategory(slug).slice(0, 12);
    return category && items.length ? [{ slug, name: category.name, books: items }] : [];
  });
  const counts = new Map<string, number>();
  for (const b of books) if (b.language) counts.set(b.language, (counts.get(b.language) ?? 0) + 1);
  const languages = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count]) => ({ name, count }));
  const categoryTiles = categories.filter((c) => inCategory(c.slug).length).slice(0, 24).map((c) => ({ slug: c.slug, name: c.name, colour: c.colour, count: inCategory(c.slug).length,
    image: contentUrl(c.image_url), covers: inCategory(c.slug).flatMap((b) => b.cover ? [b.cover] : []).slice(0, 3) }));
  const withBooks = new Set(books.map((b) => b.author_slug).filter(Boolean));
  return { sections, promos, rails, genres, languages, categoryTiles, authors: authors.filter((a) => withBooks.has(a.id)).slice(0, 20) };
}
