import { STORE } from "@/lib/store";
import CartProvider from "@/components/CartProvider";
import StoreHeader from "@/components/StoreHeader";
import SiteFooter from "@/components/SiteFooter";
import CartDrawer from "@/components/CartDrawer";
import { categoryCovers, getCategories } from "@/lib/store-data";
import { getPublicContent } from "@/lib/content";
import { publicModules, contentUrl } from "@/components/content-data";
import { buildNav } from "@/lib/navigation";
import { getReader } from "@/lib/reader-auth";
import WishlistProvider from "@/components/WishlistProvider";
import { getSiteSettings, getGstConfig } from "@/lib/site-settings";
import { themeCss } from "@/lib/theme";
import Reveal from "@/components/motion/Reveal";

// A database error must never take down every page: the frame falls back to an empty menu.
async function frameData() {
  try {
    const [categories, content, previews] = await Promise.all([getCategories(), getPublicContent(), categoryCovers()]);
    const announcement = publicModules(content.modules).find((m) => m.type === "announcement") ?? null;
    const bundles = Object.fromEntries(content.collections.map((c) => [c.slug, { title: c.title, items: c.book_slugs }]));
    return { nav: buildNav(categories), categories, previews, bundles, announcement: announcement && { title: announcement.title, link_url: contentUrl(announcement.link_url) } };
  } catch { console.error("[layout] storefront frame data unavailable"); return { nav: { primary: [], more: [] }, categories: [], previews: {}, bundles: {}, announcement: null }; }
}

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [{ nav, categories, previews, bundles, announcement }, reader, saved, gstConfig] = await Promise.all([frameData(), getReader().catch(() => null), getSiteSettings(), getGstConfig()]);
  const theme = themeCss(saved.theme);
  return <CartProvider bundles={bundles} gstRate={gstConfig.ratePercent}><WishlistProvider signedIn={!!reader}>
    {theme && <style id="theme-settings" dangerouslySetInnerHTML={{ __html: theme }} />}
    <a href="#main" className="skip-link" tabIndex={0}>Skip to content</a>
    <StoreHeader name={STORE.name} nav={nav} announcement={announcement} previews={previews} />
    <main id="main" tabIndex={-1}>{children}</main>
    <CartDrawer />
    <Reveal />
    <SiteFooter name={STORE.name} categories={categories} />
  </WishlistProvider></CartProvider>;
}
