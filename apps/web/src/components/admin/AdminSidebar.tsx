"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Near the top of the page the menu is always shown. */
const TOP_ZONE = 80;
/** Ignore scroll jitter smaller than this. */
const STEP = 6;

/**
 * The admin menu. On desktop it is the sticky sidebar. On phones it is a bar fixed to the top,
 * like the public site's header: the top row (logo, search, settings, sign out) always stays,
 * and the section row below it slides up behind the top row while scrolling down, coming back
 * as soon as the page is scrolled up. Children read the state through
 * `group-data-[nav-hidden=true]/admin` classes.
 *
 * It is fixed over a spacer of its full height rather than sticky, so hiding the row never
 * moves the page (a sticky bar would, and the browser would report that as a scroll).
 */
export function AdminSidebar({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [navHidden, setNavHidden] = useState(false);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const dy = y - lastY;
      if (y < TOP_ZONE) {
        setNavHidden(false);
        lastY = y;
      } else if (dy > STEP) {
        setNavHidden(true);
        lastY = y;
      } else if (dy < -STEP) {
        setNavHidden(false);
        lastY = y;
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // The spacer keeps the bar's full height (a transform doesn't change it), so it stays right
  // when the section row grows, for example with an orders badge.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setHeight(el.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div aria-hidden className="h-[7.75rem] md:hidden" style={height ? { height } : undefined} />
      <aside
        ref={ref}
        aria-label="Admin menu"
        data-nav-hidden={navHidden}
        // A keyboard user tabbing into the hidden row brings it back.
        onFocus={() => setNavHidden(false)}
        className={cn("group/admin", className)}
      >
        {children}
      </aside>
    </>
  );
}
