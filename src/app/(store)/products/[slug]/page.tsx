import Link from "next/link";
import { flag } from "@/lib/env";
import { notFound } from "next/navigation";
import { BadgeCheck, BookOpen, Download, FileText, Infinity as Lifetime, Layers, Lock } from "lucide-react";
import { getBook, getBooks } from "@/lib/db";
import { getPublicContent, safeUrl } from "@/lib/content";
import { bookJsonLd, jsonLdHtml } from "@/lib/catalogue";
import { siteUrl } from "@/lib/store";
import { seoMetadata, SeoHead } from "@/lib/seo-meta";
import { productDefaults, productPath } from "@/lib/seo-pages";
import { getCategories } from "@/lib/store-data";
import { publicBook, visibleBook } from "@/components/book-data";
import AddToCart from "@/components/AddToCart";
import BookCard from "@/components/BookCard";
import Carousel from "@/components/Carousel";
import ProductTile from "@/components/ProductTile";
import Morph, { morphName } from "@/components/motion/Morph";
import SampleViewer from "@/components/product/SampleViewer";
import Price from "@/components/Price";
import RichText from "@/components/RichText";
import { isBundle } from "@/lib/bundles";
import { bundleParts } from "@/lib/bundle-data";
import StickyBuy from "@/components/product/StickyBuy";
import ShareButton from "@/components/product/ShareButton";
import WishlistButton from "@/components/WishlistButton";
import BuyNow from "@/components/BuyNow";
import RecentlyViewed from "@/components/RecentlyViewed";
import { cartLines, loadOffers } from "@/lib/offer-data";
import { offerBadges } from "@/lib/offers";
import { TicketPercent } from "lucide-react";
import { isStoreOwned, STORE } from "@/lib/store";
import { bannerSections, sectionsAt } from "@/lib/home";
import { SectionList } from "@/components/home/BannerSectionView";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const book = await getBook((await params).slug);
  if (!book || !visibleBook(book)) return { title: "Add-on not found", robots: { index: false } };
  return seoMetadata(productPath(book.slug), { ...productDefaults(book), canonical: `${siteUrl()}/products/${encodeURIComponent(book.slug)}` });
}

// "2026-12-02" -> "2 Dec 2026". A year typed with two digits ("0026") is read as 20xx so old entries still look right.
function releasedOn(value: string | null) {
  const m = value?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return value;
  const year = Number(m[1]) < 100 ? 2000 + Number(m[1]) : Number(m[1]);
  return new Date(Date.UTC(year, Number(m[2]) - 1, Number(m[3]))).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export default async function BookPage({ params }: { params: Promise<{ slug: string }> }) {
  const now = new Date();
  const [book, records, content, categories] = await Promise.all([getBook((await params).slug), getBooks(), getPublicContent(), getCategories()]);
  if (!book || !visibleBook(book)) notFound();
  const live = await loadOffers();
  const view = { ...publicBook(book, now), offers: live.length ? offerBadges((await cartLines([book], now))[0], live, now) : [] };
  const enabled = flag("COMMERCE_ENABLED");
  const url = `${siteUrl()}/products/${encodeURIComponent(book.slug)}`;
  const category = categories.find((c) => c.slug === book.category_slug);
  const banners = bannerSections(content.modules);
  let sample: string | null = null;
  try { sample = safeUrl(book.sample_url); } catch { /* A malformed sample is not offered. */ }
  const others = records.filter((r) => r.slug !== book.slug && visibleBook(r)).map((r) => publicBook(r, now));
  const byAuthor = book.author_slug ? others.filter((o) => o.author_slug === book.author_slug).slice(0, 12) : [];
  const similar = others.filter((o) => o.category_slug && o.category_slug === book.category_slug && !byAuthor.includes(o)).slice(0, 12);
  // A bundle shows the TDLs inside it (the ones that can be bought today).
  const inside = isBundle(book) ? ((await bundleParts([book])).get(book.slug) ?? []).map((p) => publicBook(p, now)) : [];
  const details: [typeof BookOpen, string, string | number | null | undefined][] = [
    [FileText, "File type", book.file_format], [Layers, "File size", book.file_size], [BadgeCheck, "Released", releasedOn(view.release_date)],
  ];
  const facts = Object.entries(book.facts || {}).filter(([k]) => !k.startsWith("_"));
  const paragraphs = (book.long_description || "").split(/\n\s*\n/).filter(Boolean);
  const tabs = [
    (paragraphs.length || book.description) && { id: "about", label: inside.length ? "About this bundle" : `About this ${STORE.itemWord}`, content: <div className="prose"><RichText text={paragraphs.length ? book.long_description : book.description} /></div> },
    view.highlights.length && { id: "contents", label: "Contents", content: <ul className="contents-list">{view.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul> },
    facts.length && { id: "details", label: "More details", content: <table className="catalogue"><tbody>{facts.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody></table> },
  ].filter(Boolean) as { id: string; label: string; content: React.ReactNode }[];
  return <div className="product-page" data-book-page>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(bookJsonLd(book, url, view.saleable, now)) }} />
    <SeoHead path={productPath(book.slug)} defaults={productDefaults(book)} />
    <div className="wrap">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">/</span>{inside.length > 0 ? <><Link href="/bundles">Bundles</Link><span aria-hidden="true">/</span></> : category && <><Link href={`/category/${category.slug}`}>{category.name}</Link><span aria-hidden="true">/</span></>}<span aria-current="page">{book.title}</span></nav>
      <article className="product-main">
        <div className="product-gallery">
          <div className="gallery-stage"><Morph name={morphName(book.slug)}><ProductTile src={book.cover} title={book.title} sizes="(max-width: 900px) 90vw, 440px" priority /></Morph></div>
          {sample && <SampleViewer href={sample} title={book.title} />}
        </div>
        <div className="product-info enter">
          <div className="title-row"><h1>{book.title}</h1><div className="title-actions"><WishlistButton slug={book.slug} title={book.title} variant="page" /><ShareButton title={book.title} url={url} /></div></div>
          {book.subtitle && <p className="product-subtitle">{book.subtitle}</p>}
          {book.authorship && !isStoreOwned(book.authorship) && <p className="product-author">by {book.authorship}</p>}
          <ul className="tag-row">{category && <li><Link className="chip" href={`/category/${category.slug}`}>{category.name}</Link></li>}
            {inside.length > 0 ? <li><span className="chip">Bundle · {inside.length} TDLs</span></li> : book.file_format && <li><span className="chip">{book.file_format}</span></li>}
          </ul>
          {view.highlights.length > 0 && <ul className="key-points">{view.highlights.slice(0, 5).map((h, i) => <li key={i}><BadgeCheck size={18} aria-hidden="true" /><span>{h}</span></li>)}</ul>}
          <div className="buy-box">
            <Price book={view} size="page" />
            {view.offers.length > 0 && <ul className="offer-chips" aria-label="Offers">{view.offers.map((o) => <li key={o}><TicketPercent size={15} aria-hidden="true" />{o}</li>)}</ul>}
            <div className="buy-row" data-buy-row><BuyNow slug={book.slug} title={book.title} enabled={enabled} saleable={view.saleable} />
              <AddToCart slug={book.slug} title={book.title} enabled={enabled} saleable={view.saleable} saveable={view.saveable} variant="page" /></div>
            {!enabled && <p className="notice">Ordering opens soon. Save it for later.</p>}
            <ul className="ticks">{[[Download, inside.length ? "One ZIP with every TDL" : "Instant download"], [Lock, "Secure payment"], [BadgeCheck, "Licensed to you"], [Lifetime, "Lifetime validity"]].map(([Icon, label]) =>
              <li key={label as string}><Icon size={16} aria-hidden="true" /><span>{label as string}</span></li>)}</ul>
          </div>
          <dl className="detail-strip">{details.filter(([, , v]) => v).map(([Icon, label, value]) => <div key={label}><dt><Icon size={14} aria-hidden="true" />{label}</dt><dd>{value}</dd></div>)}</dl>
        </div>
      </article>
      <SectionList list={sectionsAt(banners, "product-below-details")} wrap="section" />
      <div className="product-sections">{tabs.map((t) => <section key={t.id} id={t.id} className="psec"><h2>{t.label}</h2>{t.content}</section>)}</div>
      {inside.length > 0 && <div className="section"><h2 className="pack-inside">Inside this bundle · {inside.length} TDLs</h2>
        <ul className="pack-grid">{inside.map((b) => <li key={b.slug}><BookCard book={b} enabled={enabled} /></li>)}</ul></div>}
      <SectionList list={sectionsAt(banners, "product-below-tabs")} wrap="section" />
      {byAuthor.length > 0 && !isStoreOwned(book.authorship) && <div className="section"><Carousel title={`More by ${book.authorship}`}>{byAuthor.map((b) => <BookCard key={b.slug} book={b} enabled={enabled} />)}</Carousel></div>}
      {similar.length > 0 && <div className="section"><Carousel title="Similar add-ons" href={category ? `/category/${category.slug}` : "/search"}>{similar.map((b) => <BookCard key={b.slug} book={b} enabled={enabled} />)}</Carousel></div>}
      <RecentlyViewed current={book.slug} />
    </div>
    <StickyBuy><Price book={view} /><AddToCart slug={book.slug} title={book.title} enabled={enabled} saleable={view.saleable} saveable={view.saveable} variant="page" /></StickyBuy>
  </div>;
}
