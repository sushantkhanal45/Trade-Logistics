"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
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
                "relative flex h-11 items-center rounded-md px-3 text-[15px] transition-colors duration-200 hover:bg-muted hover:text-foreground",
                current ? "font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              {l.label}
              <span
                aria-hidden
                className={cn("absolute inset-x-3 -bottom-[11px] h-0.5 rounded-full bg-primary", current ? "block" : "hidden")}
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/* ── Phone and tablet ────────────────────────────────────── */

type MenuProps = {
  links: NavLink[];
  quote: NavLink;
  labels: { menu: string; close: string };
};

/** Reads the URL, so the header wraps it in a Suspense boundary with `MobileMenuPanel` as the fallback. */
export function MobileMenu(props: MenuProps) {
  return <MobileMenuPanel {...props} pathname={usePathname()} />;
}

export function MobileMenuPanel({ links, quote, labels, pathname = null }: MenuProps & { pathname?: string | null }) {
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
    return () => {
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onResize);
      root.style.overflow = previous;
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
        className="grid size-11 place-items-center rounded-md text-foreground transition-colors duration-200 hover:bg-muted"
      >
        {open ? <X aria-hidden className="size-6" strokeWidth={1.5} /> : <Menu aria-hidden className="size-6" strokeWidth={1.5} />}
      </button>

      {/* Dimmed page behind the menu; tapping it closes the menu. */}
      <div
        aria-hidden
        onClick={() => setOpen(false)}
        className={cn("fixed inset-x-0 bottom-0 top-16 bg-foreground/30", open ? "block" : "hidden")}
      />

      <div
        id={panelId}
        hidden={!open}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-card shadow-[0_16px_32px_-16px_rgb(15_23_42/0.25)]"
      >
        <nav aria-label={labels.menu} className="mx-auto max-w-[1200px] px-4 pb-6 pt-2 md:px-6">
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
          <Link
            href={quote.href}
            onClick={() => setOpen(false)}
            className="mt-4 flex h-12 items-center justify-center gap-2 rounded-md bg-primary px-5 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover"
          >
            {quote.label}
            <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
          </Link>
        </nav>
      </div>
    </>
  );
}
