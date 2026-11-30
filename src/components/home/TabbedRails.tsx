"use client";

import { useState, type ReactNode } from "react";
import Carousel from "../Carousel";

// Several shelves (bestsellers, new, offers) as one section with tabs, instead of a long stack of rows.
export default function TabbedRails({ heading, tabs }: { heading: string; tabs: { key: string; title: string; tagline?: string; href: string; cards: ReactNode[] }[] }) {
  const [active, setActive] = useState(tabs[0]?.key);
  const tab = tabs.find((t) => t.key === active) ?? tabs[0];
  if (!tab) return null;
  return <section className="wrap section tabbed" aria-label={heading}>
    <Carousel key={tab.key} title={tab.title} href={tab.href} label={tab.title} headLeft={<div className="tabbed-head">
      <h2>{heading}</h2>
      <div className="tab-row" role="tablist" aria-label={heading}>{tabs.map((t) => <button key={t.key} type="button" role="tab" aria-selected={t.key === tab.key} onClick={() => setActive(t.key)}>{t.title}</button>)}</div>
    </div>}>{tab.cards}</Carousel>
  </section>;
}
