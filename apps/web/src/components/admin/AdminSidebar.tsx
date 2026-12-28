"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { buttonClass } from "@/components/admin/form";
import { SidebarLabel, railItem } from "@/components/admin/SidebarLabel";
import { SIDEBAR_EVENT, SIDEBAR_KEY } from "@/lib/admin/sidebar";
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

const isCollapsed = () => document.documentElement.dataset.sidebar === "collapsed";

function setCollapsed(collapsed: boolean) {
  if (collapsed) document.documentElement.dataset.sidebar = "collapsed";
  else delete document.documentElement.dataset.sidebar;
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "expanded");
  } catch {
    // Storage blocked: the choice lasts until the page is reloaded.
  }
  window.dispatchEvent(new Event(SIDEBAR_EVENT));
}

function subscribe(onChange: () => void) {
  // A change in another tab arrives as a storage event: apply it here too.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== SIDEBAR_KEY) return;
    if (e.newValue === "collapsed") document.documentElement.dataset.sidebar = "collapsed";
    else delete document.documentElement.dataset.sidebar;
    onChange();
  };
  window.addEventListener(SIDEBAR_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(SIDEBAR_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Desktop: shrinks the sidebar to a rail of icons, or opens it again. The state lives on
 * <html> (set before the first paint from localStorage, see lib/admin/sidebar.ts), so the
 * server renders the open sidebar and this button reads the real state after hydration.
 */
export function SidebarToggle({ className }: { className?: string }) {
  const collapsed = useSyncExternalStore(subscribe, isCollapsed, () => false);

  // In development, React's Strict Mode remount resets <html> to its JSX attributes, clearing
  // the one the <head> script set: put it back before paint. A no-op in production.
  useLayoutEffect(() => {
    try {
      if (localStorage.getItem(SIDEBAR_KEY) === "collapsed" && !isCollapsed()) setCollapsed(true);
    } catch {
      // Storage blocked: nothing was saved.
    }
  }, []);

  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <button
      type="button"
      onClick={() => setCollapsed(!collapsed)}
      className={cn(buttonClass.ghost, railItem, "w-11 px-0", className)}
    >
      <Icon aria-hidden className="size-5" strokeWidth={1.5} />
      <SidebarLabel className="sr-only">{collapsed ? "Expand menu" : "Collapse menu"}</SidebarLabel>
    </button>
  );
}
