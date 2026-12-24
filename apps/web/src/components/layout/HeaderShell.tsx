"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Below this, the header is always shown in full. */
const TOP_ZONE = 120;
/** Ignore scroll jitter smaller than this. */
const STEP = 6;

/**
 * The header, fixed to the top. While the page is scrolled it slims down: the info bar folds
 * away, the logo row gets shorter and the category and page-link row slides away, coming back
 * as soon as the visitor scrolls up. Children read the state through `group-data-[…]/header`
 * classes.
 *
 * It is fixed over a spacer of its full height rather than sticky: a sticky header sits in the
 * page flow, so changing its height moves the page, which the browser reports as a scroll and
 * the header would flicker. Also publishes the header's current height as --header-h, so
 * sticky side panels sit just below it.
 */
export function HeaderShell({
  className,
  spacerClassName,
  children,
}: {
  className?: string;
  /** Full (unscrolled) height of the header, reserved in the page flow. */
  spacerClassName: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  const [navHidden, setNavHidden] = useState(false);
  // The nav row clips its content only while hidden or moving, so the category panel can open below it.
  const [clip, setClip] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const dy = y - lastY;
      // Leave the header alone while one of its menus or the search panel is open.
      if (ref.current?.querySelector('[aria-expanded="true"]')) {
        lastY = y;
        return;
      }
      if (y < TOP_ZONE) {
        setCompact(false);
        setNavHidden(false);
        lastY = y;
      } else if (dy > STEP) {
        setCompact(true);
        setNavHidden(true);
        setClip(true);
        lastY = y;
      } else if (dy < -STEP) {
        setCompact(true);
        setNavHidden(false);
        lastY = y;
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (navHidden) return;
    const t = setTimeout(() => setClip(false), 250);
    return () => clearTimeout(t);
  }, [navHidden]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty("--header-h", `${el.offsetHeight}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div aria-hidden className={spacerClassName} />
      <header
        ref={ref}
        data-compact={compact}
        data-nav-hidden={navHidden}
        data-clip={clip}
        className={cn("group/header", className)}
      >
        {children}
      </header>
    </>
  );
}
