"use client";

import { BookOpen, ChevronDown, HelpCircle, Layers, MessageCircleQuestion, Package, RotateCcw, UserRound } from "lucide-react";
import { useEffect, useRef } from "react";
import { typeOf } from "@/lib/home-sections";

export type FaqItem = { question: string; answer: string };
const DEFAULT_ITEMS = (typeOf("faq")?.blocks?.defaults ?? []) as FaqItem[];
const FAQ_ICONS = [BookOpen, UserRound, Package, Layers, RotateCcw, HelpCircle];

// Questions beside one accordion: opening a question closes the one that was open, and the list fills the width.
export default function FaqGrid({ items = DEFAULT_ITEMS, heading = "Good to know", supportEmail = "" }: { items: FaqItem[]; heading?: string; supportEmail?: string }) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    // Opening one closes the others (the native `name` grouping does this in newer browsers; this keeps older ones the same).
    const onToggle = (event: Event) => {
      const opened = event.target as HTMLDetailsElement;
      if (!opened.open) return;
      el.querySelectorAll<HTMLDetailsElement>("details[open]").forEach((d) => { if (d !== opened) d.open = false; });
    };
    el.addEventListener("toggle", onToggle, true);
    return () => el.removeEventListener("toggle", onToggle, true);
  }, []);
  if (!items.length) return null;
  return <section id="faq" className="wrap section">
    <div className="faq-top">
      <div className="faq-intro-head">
        <span className="faq-intro-badge" aria-hidden="true"><MessageCircleQuestion size={22} strokeWidth={1.75} /></span>
        {heading && <h2>{heading}</h2>}
      </div>
      <p>{supportEmail ? <>Quick answers to common questions. Need help? <a href={`mailto:${supportEmail}`}>Write to support</a>.</> : "Quick answers to common questions about our add-ons."}</p>
    </div>
    <div className="faq-layout">
      <div className="faq-illustration">
        <img src="/assets/tallysync-faq.jpg" alt="TallySync" loading="lazy" />
      </div>
      <div className="faq-list" ref={list}>{items.map((x, i) => {
        const Icon = FAQ_ICONS[i % FAQ_ICONS.length];
        return <details key={i} name="faq" className="faq-item" open={i === 0}>
          <summary>
            <span className="faq-q-wrap">
              <span className="faq-q-icon" aria-hidden="true"><Icon size={18} strokeWidth={1.8} /></span>
              <span>{x.question}</span>
            </span>
            <span className="faq-chevron" aria-hidden="true"><ChevronDown size={18} strokeWidth={2} /></span>
          </summary>
          <p>{x.answer}</p>
        </details>;
      })}</div>
    </div>
  </section>;
}
