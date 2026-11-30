"use client";

import { useEffect, useState, type ReactNode } from "react";

// Phones: once the main buy buttons scroll out of view, price and the add button stay pinned to the bottom of the screen.
export default function StickyBuy({ children }: { children: ReactNode }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const target = document.querySelector("[data-buy-row]");
    if (!target) return;
    const watch = new IntersectionObserver(([entry]) => setShow(!entry.isIntersecting && entry.boundingClientRect.top < 0), { threshold: 0 });
    watch.observe(target);
    return () => watch.disconnect();
  }, []);
  return <div className="sticky-buy" data-show={show ? "true" : undefined} aria-hidden={show ? undefined : "true"}>{children}</div>;
}
