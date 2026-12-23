"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, ChevronDown, LayoutGrid } from "lucide-react";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { cn } from "@/lib/utils";

export type MenuCategory = { href: string; name: string; icon: string; count: string };

/** "All categories" button in the header's second row, opening a panel of every category. */
export function CategoryMenu({
  label,
  categories,
  viewAll,
}: {
  label: string;
  categories: MenuCategory[];
  viewAll: { href: string; label: string };
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="btn btn-primary btn-sm shrink-0 pr-3.5"
      >
        <LayoutGrid aria-hidden className="size-4" strokeWidth={2} />
        {label}
        <ChevronDown
          aria-hidden
          className={cn("size-4 transition-transform duration-200", open && "rotate-180")}
          strokeWidth={2}
        />
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="absolute top-full left-0 z-50 mt-2 w-[min(40rem,calc(100vw-3rem))] rounded-2xl border border-border bg-card p-3 shadow-(--shadow-float)"
      >
        <ul className="grid grid-cols-2 gap-1">
          {categories.map((c) => (
            <li key={c.href}>
              <Link
                href={c.href}
                onClick={() => setOpen(false)}
                className="group flex items-center gap-3 rounded-xl p-2.5 transition-colors duration-200 hover:bg-muted"
              >
                <span className="icon-well size-10">
                  <CategoryIcon name={c.icon} aria-hidden className="size-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold group-hover:text-primary">{c.name}</span>
                  <span className="block text-xs text-muted-foreground">{c.count}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Link
          href={viewAll.href}
          onClick={() => setOpen(false)}
          className="mt-2 flex min-h-11 items-center justify-between rounded-xl border-t border-border px-3 pt-2 text-sm font-semibold text-primary hover:underline"
        >
          {viewAll.label}
          <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
        </Link>
      </div>
    </div>
  );
}
