import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { NavCategory } from "@/lib/navigation";

type Nav = { primary: NavCategory[]; more: NavCategory[] };

// The header menu: every category in one mega panel, then the few places most visitors want.
export function MainNav({ nav }: { nav: Nav }) {
  const all = [...nav.primary, ...nav.more];
  return <nav className="main-nav" aria-label="Shop">
    {all.length > 0
      ? <div className="mega"><Link className="mega-trigger" href="/search">All add-ons <ChevronDown size={15} aria-hidden="true" /></Link>
          <div className="mega-panel mega-all">{all.map((c) => <div key={c.slug} className="mega-links"><Link className="mega-head" href={`/category/${c.slug}`}>{c.name}</Link>
            {c.children.map((child) => <Link key={child.slug} href={`/category/${child.slug}`}>{child.name}</Link>)}</div>)}</div></div>
      : <Link href="/search">All add-ons</Link>}
    <Link href="/bundles">Bundles</Link>
    <Link href="/search?sort=new">New</Link>
    <Link href="/search?sort=popular">Bestsellers</Link>
    <Link href="/search?offer=1" className="deal-link">Offers</Link>
  </nav>;
}

// Phones and tablets: the same places as a row of chips under the search, then the categories.
export function ChipRow({ nav }: { nav: Nav }) {
  return <nav className="chip-row wrap" aria-label="Shop">
    <Link href="/search">All add-ons</Link><Link href="/bundles">Bundles</Link><Link href="/search?sort=new">New</Link>
    <Link href="/search?sort=popular">Bestsellers</Link><Link href="/search?offer=1" className="deal-link">Offers</Link>
    {nav.primary.map((c) => <Link key={c.slug} href={`/category/${c.slug}`}>{c.name}</Link>)}
  </nav>;
}
