import Link from "next/link";
import { Download, FileText, Headphones, HelpCircle, Infinity as Lifetime, ShieldCheck, ShoppingBag, Tag, UserRound, Zap } from "lucide-react";
import { STORE } from "@/lib/store";

const TRUST: [typeof Zap, string, string][] = [[Zap, "Instant download", "Right after payment"], [ShieldCheck, "Secure checkout", "Razorpay protected"], [Lifetime, "Lifetime validity", "Re-download any time"], [Headphones, "Real support", "We reply within a day"]];

export default function SiteFooter({ name, categories }: { name: string; categories: { slug: string; name: string }[] }) {
  const [brand, by] = name.includes(" by ") ? [name.split(" by ")[0], name.split(" by ").slice(1).join(" by ")] : [name, ""];
  const cols: [string, typeof ShoppingBag, [string, string][]][] = [
    ["Shop", ShoppingBag, [[`All ${STORE.itemWord}s`, "/search"], ["Bundles", "/bundles"], ["New", "/search?sort=new"], ["Offers", "/search?offer=1"], ["Wishlist", "/wishlist"]]],
    ["Account", UserRound, [["Library", "/library"], ["Bag", "/cart"], ["Sign in", "/login"]]],
    ["Help", HelpCircle, [["Delivery", "/delivery-policy"], ["Refunds", "/refund-policy"], ["Privacy", "/privacy"], ["Terms", "/terms"]]],
  ];
  return <footer className="site-footer">
    <div className="trust-band"><div className="wrap">
      <ul className="trust-row">{TRUST.map(([Icon, title, note]) => <li key={title}><Icon size={24} strokeWidth={1.75} aria-hidden="true" /><p><strong>{title}</strong><span>{note}</span></p></li>)}</ul>
    </div></div>
    <div className="wrap">
      <div className="footer-top">
        <div className="footer-brand">
          <Link href="/" className="logo footer-logo"><span className="logo-word"><img src="/assets/tallysync-logo.png" alt={brand} style={{ height: 38, width: "auto", objectFit: "contain" }} /></span>{by && <span className="eyebrow">By {by}</span>}</Link>
          <p className="footer-about">{STORE.footerAbout}</p>
        </div>
        {cols.map(([title, Icon, links]) => <div key={title} className="footer-col">
          <h2><span className="footer-col-icon" aria-hidden="true"><Icon size={16} strokeWidth={1.85} /></span><span>{title}</span></h2>
          <ul>{links.map(([label, href]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
        </div>)}
      </div>
      {categories.length > 0 && <div className="popular">
        <div className="popular-head"><span className="popular-badge" aria-hidden="true"><Tag size={15} strokeWidth={1.85} /></span><h2>Popular categories</h2></div>
        <ul>{categories.slice(0, 16).map((c) =>
          <li key={c.slug}><Link className="chip" href={`/category/${c.slug}`}><FileText size={13} aria-hidden="true" /><span>{c.name}</span></Link></li>)}</ul>
      </div>}
    </div>
    <div className="footer-bottom">
      <div className="wrap footer-legal">
        <span>© {new Date().getFullYear()} {name}. All rights reserved.</span>
        <span className="footer-legal-note"><Download size={14} aria-hidden="true" /><span>{STORE.footerLegal}</span></span>
      </div>
    </div>
  </footer>;
}
