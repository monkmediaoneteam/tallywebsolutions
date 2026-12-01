import Link from "next/link";
import { ArrowUpRight, Layers } from "lucide-react";
import Cover from "../Cover";

// Category tiles: modern full-width SaaS category cards with artwork or icon badge, count pill, and arrow.
export default function CategoryTiles({ tiles, heading = "Browse by category", subheading = "", linkLabel = "All add-ons", tileWidth = 260 }: { tiles: { slug: string; name: string; count: number; image?: string | null; covers: string[] }[]; heading?: string; subheading?: string; linkLabel?: string; tileWidth?: number }) {
  if (!tiles.length) return null;
  const anyArt = tiles.some((t) => t.image || t.covers.length);
  return <section className="wrap section">
    {(heading || linkLabel) && <div className="section-head reveal">{subheading ? <div>{heading && <h2>{heading}</h2>}<p>{subheading}</p></div> : heading ? <h2>{heading}</h2> : <span />}{linkLabel && <Link className="link-line" href="/search">{linkLabel} <span aria-hidden="true">→</span></Link>}</div>}
    <ul className={`tile-grid${anyArt ? "" : " tile-grid-compact"}`} style={tileWidth !== 260 ? { "--tile": `${tileWidth}px` } as React.CSSProperties : undefined}>{tiles.map((t) => <li key={t.slug} className="reveal">
      <Link className={`cat-tile surface surface-hover${anyArt ? "" : " cat-tile-compact"}`} href={`/category/${t.slug}`}>
        <div className="cat-head">
          {t.image ? <span className="cat-thumb" aria-hidden="true"><img src={t.image} alt="" loading="lazy" /></span>
            : t.covers.length ? <span className="cat-thumb" aria-hidden="true"><Cover src={t.covers[0]} title={t.name} sizes="64px" /></span>
            : <span className="cat-icon-badge" aria-hidden="true"><Layers size={20} strokeWidth={1.8} /></span>}
          <span className="cat-arrow" aria-hidden="true"><ArrowUpRight size={17} /></span>
        </div>
        <span className="cat-name">{t.name}</span>
        <span className="cat-meta"><span className="cat-count-pill">{t.count} {t.count === 1 ? "add-on" : "add-ons"}</span><span className="cat-explore">Explore</span></span>
      </Link></li>)}</ul>
  </section>;
}
