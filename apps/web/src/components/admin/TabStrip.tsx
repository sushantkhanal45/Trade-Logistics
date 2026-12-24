"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A row of tab links that scrolls sideways on narrow screens. On each visit it brings the
 * current tab (`aria-current="page"`) into view, so on a phone the selected tab is never
 * scrolled off the edge. Only the strip scrolls, never the page.
 */
export function TabStrip({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const strip = ref.current;
    const current = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!strip || !current) return;
    const s = strip.getBoundingClientRect();
    const c = current.getBoundingClientRect();
    if (c.left >= s.left && c.right <= s.right) return; // already in view
    // Centre it; the browser keeps scrollLeft within the strip.
    strip.scrollLeft += c.left - s.left - (s.width - c.width) / 2;
  });

  return (
    <nav ref={ref} aria-label={label} className={className}>
      {children}
    </nav>
  );
}
