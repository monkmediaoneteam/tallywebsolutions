import BookCard from "../BookCard";
import Carousel from "../Carousel";
import PickOne from "./PickOne";
import type { PublicBook } from "../book-data";
import type { Collection } from "@/lib/content";
import { plainText } from "@/lib/rich-text";

// One swipeable row per bundle, like the other product rows: the bundle's name and one-line description, then the bundle itself
// (one product, one price) followed by the TDLs inside it (ten by default), and a link to the bundle's page.
export default function CollectionRows({ collections, books, enabled, heading, subheading, limit, cardWidth = 216 }: {
  collections: Collection[]; books: PublicBook[]; enabled: boolean; heading: string; subheading: string; limit: number; cardWidth?: number;
}) {
  const bySlug = new Map(books.map((b) => [b.slug, b]));
  const rows = collections.map((c) => ({
    c, bundle: bySlug.get(c.slug), items: c.book_slugs.map((s) => bySlug.get(s)).filter((b): b is PublicBook => Boolean(b)).slice(0, limit),
  })).filter((r) => r.items.length > 0);
  if (!rows.length) return null;
  return <>
    {heading && <div className="wrap section pack-intro"><h2>{heading}</h2>{subheading && <p>{subheading}</p>}</div>}
    {rows.map(({ c, bundle, items }) => <div className={`wrap section${bundle ? " spotlight" : ""}`} key={c.slug} data-card={cardWidth !== 216 ? "" : undefined}
      style={cardWidth !== 216 ? { "--card": `${cardWidth}px` } as React.CSSProperties : undefined}>
      {bundle && <div className="spot-bundle"><p className="spot-label">Bundle · includes the {items.length} add-ons on the right</p><PickOne self={bundle.slug} bundle={bundle.slug} items={items.map((i) => i.slug)}><BookCard book={bundle} enabled={enabled} morph={false} /></PickOne></div>}
      <Carousel title={c.title} tagline={bundle ? `Everything here is already inside the bundle. ${plainText(c.description) || ""}`.trim() : plainText(c.description) || undefined} href={bundle ? `/products/${encodeURIComponent(c.slug)}` : undefined}>
        {items.map((b) => bundle
          ? <PickOne key={b.slug} self={b.slug} bundle={bundle.slug} items={items.map((i) => i.slug)}><BookCard book={b} enabled={enabled} morph={false} /></PickOne>
          : <BookCard key={b.slug} book={b} enabled={enabled} morph={false} />)}</Carousel>
    </div>)}
  </>;
}
