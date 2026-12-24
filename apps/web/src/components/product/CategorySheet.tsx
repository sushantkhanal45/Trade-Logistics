"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, LayoutGrid, X } from "lucide-react";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { cn } from "@/lib/utils";

export type SheetCategory = { href: string; name: string; icon: string | null | undefined; count: string; current: boolean };

/**
 * Phones: one button showing the current category; it opens a sheet from the bottom with
 * every category, so buyers switch without a sideways-scrolling row. Wider screens show the
 * category chips instead.
 */
export function CategorySheet({
  categories,
  allHref,
  labels,
}: {
  categories: SheetCategory[];
  allHref: string;
  labels: { category: string; title: string; all: string; close: string };
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const current = categories.find((c) => c.current);

  useEffect(() => {
    if (!open) return;
    const opener = button.current;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    // The page behind stays put while the sheet is open.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      opener?.focus({ preventScroll: true });
    };
  }, [open]);

  const close = () => setOpen(false);
  const row =
    "flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 transition-colors duration-200 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring";

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-xl border border-border bg-background p-2 pr-3 text-left transition-colors duration-200 hover:border-primary"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary text-on-primary">
          <CategoryIcon name={current?.icon} aria-hidden className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-muted-foreground">{labels.category}</span>
          <span className="block truncate font-semibold">{current?.name ?? labels.all}</span>
        </span>
        <ChevronDown aria-hidden className="size-5 shrink-0 text-primary" strokeWidth={2} />
      </button>

      {/* Rendered while closed so it can slide; inert keeps it out of reach until opened. */}
      <div inert={!open} className={cn("fixed inset-0 z-[60]", !open && "pointer-events-none")}>
        <div
          aria-hidden
          onClick={close}
          className={cn(
            "absolute inset-0 bg-foreground/45 transition-opacity duration-200 motion-reduce:transition-none",
            open ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className={cn(
            "absolute inset-x-0 bottom-0 flex max-h-[80vh] flex-col rounded-t-2xl bg-card pb-[env(safe-area-inset-bottom)] shadow-(--shadow-float) transition-transform duration-300 ease-out motion-reduce:transition-none",
            open ? "translate-y-0" : "translate-y-full",
          )}
        >
          <span aria-hidden className="mx-auto mt-2.5 block h-1 w-10 rounded-full bg-border" />
          <div className="flex items-center justify-between gap-3 px-4 pt-2 pb-2">
            <h2 id={titleId} className="text-lg font-semibold">
              {labels.title}
            </h2>
            <button
              ref={closeButton}
              type="button"
              onClick={close}
              aria-label={labels.close}
              className="grid size-11 place-items-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground"
            >
              <X aria-hidden className="size-5" strokeWidth={2} />
            </button>
          </div>
          <ul className="overflow-y-auto overscroll-contain px-2 pb-3">
            <li>
              <Link href={allHref} onClick={close} className={row}>
                <span className="icon-well size-10">
                  <LayoutGrid aria-hidden className="size-[18px]" strokeWidth={1.75} />
                </span>
                <span className="flex-1 font-medium">{labels.all}</span>
              </Link>
            </li>
            {categories.map((c) => (
              <li key={c.href}>
                <Link
                  href={c.href}
                  onClick={close}
                  aria-current={c.current ? "page" : undefined}
                  className={cn(row, c.current && "bg-primary-soft hover:bg-primary-soft")}
                >
                  <span className={cn("icon-well size-10", c.current && "bg-primary text-on-primary")}>
                    <CategoryIcon name={c.icon} aria-hidden className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block leading-snug", c.current ? "font-semibold text-primary" : "font-medium")}>
                      {c.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">{c.count}</span>
                  </span>
                  {c.current && <Check aria-hidden className="size-5 shrink-0 text-primary" strokeWidth={2.25} />}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
