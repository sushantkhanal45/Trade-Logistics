"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import type { MenuCategory } from "./CategoryMenu";
import { cn } from "@/lib/utils";

export type NavLink = { href: string; label: string };

/** A link is current on its own page and on every page below it (e.g. a category under Products). */
const isCurrent = (pathname: string | null, href: string) =>
  pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));

/* ── Desktop ─────────────────────────────────────────────── */

/** Reads the URL, so the header wraps it in a Suspense boundary with `DesktopNavLinks` as the fallback. */
export function DesktopNav({ links }: { links: NavLink[] }) {
  return <DesktopNavLinks links={links} pathname={usePathname()} />;
}

export function DesktopNavLinks({ links, pathname = null }: { links: NavLink[]; pathname?: string | null }) {
  return (
    <ul className="flex items-center gap-1">
      {links.map((l) => {
        const current = isCurrent(pathname, l.href);
        return (
          <li key={l.href}>
            <Link
              href={l.href}
              aria-current={current ? "page" : undefined}
              className={cn(
                "flex h-10 items-center rounded-full px-3 text-[15px] font-medium whitespace-nowrap transition-colors duration-200 hover:bg-muted hover:text-foreground xl:px-3.5",
                current ? "bg-primary-soft text-primary" : "text-foreground/80",
              )}
            >
              {l.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/* ── Phone and tablet ────────────────────────────────────── */

/**
 * Everything on the page except the header holding `from`: the siblings of the header and of
 * each of its ancestors up to <body>. Skips what is already inert, and custom elements such as
 * Next's route announcer, which must keep announcing the page the menu leads to.
 */
function pageOutside(from: Element | null): HTMLElement[] {
  const found: HTMLElement[] = [];
  for (let node = from?.closest("header") ?? null; node && node !== document.body; node = node.parentElement) {
    for (const sibling of node.parentElement?.children ?? []) {
      if (sibling !== node && sibling instanceof HTMLElement && !sibling.inert && !sibling.localName.includes("-")) {
        found.push(sibling);
      }
    }
  }
  return found;
}

type MenuProps = {
  links: NavLink[];
  quote: NavLink;
  categories?: MenuCategory[];
  labels: { menu: string; close: string; categories?: string };
};

/** Reads the URL, so the header wraps it in a Suspense boundary with `MobileMenuPanel` as the fallback. */
export function MobileMenu(props: MenuProps) {
  return <MobileMenuPanel {...props} pathname={usePathname()} />;
}

export function MobileMenuPanel({ links, quote, categories = [], labels, pathname = null }: MenuProps & { pathname?: string | null }) {
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // Following a link closes the menu (the header stays mounted across pages).
  if (pathname !== openedAt) {
    setOpenedAt(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    // Widening past the breakpoint shows the desktop navigation instead.
    const desktop = window.matchMedia("(min-width: 1024px)");
    const onResize = () => desktop.matches && setOpen(false);
    document.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onResize);
    // Keep the page behind the menu from scrolling.
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    // ...and out of reach: Tab stays in the header and the menu, and screen readers skip the page.
    const behind = pageOutside(button.current);
    for (const el of behind) el.inert = true;
    return () => {
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onResize);
      root.style.overflow = previous;
      for (const el of behind) el.inert = false;
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? labels.close : labels.menu}
        onClick={() => setOpen((o) => !o)}
        className="grid size-11 place-items-center rounded-full text-foreground transition-colors duration-200 hover:bg-muted"
      >
        {open ? <X aria-hidden className="size-6" strokeWidth={1.5} /> : <Menu aria-hidden className="size-6" strokeWidth={1.5} />}
      </button>

      {/* Dimmed page below the header (wherever it sits); tapping it closes the menu. */}
      <div
        aria-hidden
        onClick={() => setOpen(false)}
        className={cn("absolute inset-x-0 top-full h-dvh bg-foreground/30", open ? "block" : "hidden")}
      />

      <div
        id={panelId}
        hidden={!open}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-6.5rem)] overflow-y-auto border-b border-border bg-card shadow-[0_16px_32px_-16px_rgb(15_23_42/0.25)]"
      >
        <nav aria-label={labels.menu} className="shell pb-6 pt-2">
          <ul className="divide-y divide-border">
            {links.map((l) => {
              const current = isCurrent(pathname, l.href);
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={current ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex min-h-13 items-center gap-3 text-[17px] transition-colors duration-200 hover:text-primary",
                      current ? "font-semibold text-primary" : "text-foreground",
                    )}
                  >
                    <span aria-hidden className={cn("h-5 w-0.5 rounded-full", current ? "bg-primary" : "bg-transparent")} />
                    {l.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          {categories.length > 0 && (
            <>
              <p className="mt-5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{labels.categories}</p>
              <ul className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
                {categories.map((c) => (
                  <li key={c.href}>
                    <Link
                      href={c.href}
                      onClick={() => setOpen(false)}
                      className="flex min-h-12 items-center gap-3 rounded-xl px-1 transition-colors duration-200 hover:bg-muted"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                        <CategoryIcon name={c.icon} aria-hidden className="size-4" />
                      </span>
                      <span className="text-[15px]">{c.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          <Link
            href={quote.href}
            onClick={() => setOpen(false)}
            className="btn btn-primary btn-lg mt-5"
          >
            {quote.label}
            <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
          </Link>
        </nav>
      </div>
    </>
  );
}
