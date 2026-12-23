import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

type Labels = {
  pagination: string;
  previousPage: string;
  nextPage: string;
  goToPage: string;
  pageOf: string;
};

/** "1 … 4 5 6 … 12": first, last, and the current page with one neighbour each side. */
export function pageWindow(page: number, pageCount: number): (number | "gap")[] {
  const pages = new Set([1, pageCount, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((p, i) => {
    const prev = sorted[i - 1];
    if (prev !== undefined && p - prev === 2) out.push(prev + 1); // a gap of one page: show it instead of "…"
    else if (prev !== undefined && p - prev > 2) out.push("gap");
    out.push(p);
  });
  return out;
}

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? "");

const box =
  "inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-full px-3 text-sm font-medium transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * Plain links, so it works before JavaScript loads and every page has its own URL.
 * Page 1 has no ?page= so the category's main address never changes.
 */
export function Pagination({
  page,
  pageCount,
  href,
  locale,
  labels,
}: {
  page: number;
  pageCount: number;
  href: (page: number) => string;
  locale: Locale;
  labels: Labels;
}) {
  if (pageCount <= 1) return null;
  const n = (v: number) => formatNumber(v, locale);

  return (
    <nav aria-label={labels.pagination} className="flex items-center justify-between gap-2 sm:justify-center">
      <Step href={page > 1 ? href(page - 1) : null} rel="prev">
        <ChevronLeft aria-hidden className="size-4" />
        <span>{labels.previousPage}</span>
      </Step>

      {/* Phones: a summary instead of the number row. */}
      <p className="text-sm text-muted-foreground sm:hidden">
        {fill(labels.pageOf, { page: n(page), total: n(pageCount) })}
      </p>

      <ol className="hidden items-center gap-1 sm:flex">
        {pageWindow(page, pageCount).map((p, i) =>
          p === "gap" ? (
            <li key={`gap-${i}`} aria-hidden className="w-8 text-center text-muted-foreground">
              …
            </li>
          ) : (
            <li key={p}>
              <Link
                href={href(p)}
                aria-label={fill(labels.goToPage, { page: n(p) })}
                aria-current={p === page ? "page" : undefined}
                className={cn(
                  box,
                  "tabular-nums",
                  p === page ? "bg-primary text-on-primary" : "border border-border bg-card hover:border-primary hover:text-primary",
                )}
              >
                {n(p)}
              </Link>
            </li>
          ),
        )}
      </ol>

      <Step href={page < pageCount ? href(page + 1) : null} rel="next">
        <span>{labels.nextPage}</span>
        <ChevronRight aria-hidden className="size-4" />
      </Step>
    </nav>
  );
}

function Step({ href, rel, children }: { href: string | null; rel: "prev" | "next"; children: ReactNode }) {
  const className = cn(box, "border border-border bg-card");
  return href ? (
    <Link href={href} rel={rel} className={cn(className, "hover:border-primary hover:text-primary")}>
      {children}
    </Link>
  ) : (
    <span aria-disabled="true" className={cn(className, "text-muted-foreground opacity-50")}>
      {children}
    </span>
  );
}
