import Link from "next/link";
import { ArrowRight, FileText, LayoutGrid } from "lucide-react";
import type { CategorySummary } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "./CategoryIcon";

type Labels = { all: string; quoteTitle: string; quoteText: string; quoteCta: string };

/**
 * Left column of the product pages (desktop): every category, the current one marked,
 * and a short quote prompt underneath. Phones get `CategoryChips` instead.
 */
export function CategorySidebar({
  locale,
  categories,
  current,
  count,
  num,
  labels,
}: {
  locale: string;
  categories: CategorySummary[];
  /** Category slug, or null on the all-products page. */
  current: string | null;
  /** "4 products", for screen readers and the tooltip. */
  count: (n: number) => string;
  /** The bare number, in the page's digits. */
  num: (n: number) => string;
  labels: Labels;
}) {
  const row = "flex min-h-11 items-center gap-3 rounded-xl px-2.5 text-[15px] transition-colors duration-200";
  return (
    <aside className="hidden space-y-4 lg:block">
      <nav aria-label={labels.all} className="surface p-2">
        <ul>
          <li>
            <Link
              href={`/${locale}/products`}
              aria-current={current === null ? "page" : undefined}
              className={cn(row, current === null ? "bg-primary-soft font-semibold text-primary" : "hover:bg-muted")}
            >
              <LayoutGrid aria-hidden className="size-[18px] shrink-0 text-primary" strokeWidth={1.75} />
              {labels.all}
            </Link>
          </li>
          {categories.map((c) => {
            const active = c.slug === current;
            return (
              <li key={c.slug}>
                <Link
                  href={`/${locale}/products/${c.slug}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(row, active ? "bg-primary-soft font-semibold text-primary" : "hover:bg-muted")}
                >
                  <CategoryIcon name={c.icon} aria-hidden className="size-[18px] shrink-0 text-primary" />
                  <span className="min-w-0 flex-1 leading-snug">{c.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums" aria-hidden>
                    {num(c.productCount)}
                  </span>
                  <span className="sr-only">{count(c.productCount)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="rounded-2xl bg-sand p-5">
        <span className="grid size-10 place-items-center rounded-full bg-card text-brass-deep">
          <FileText aria-hidden className="size-5" strokeWidth={1.75} />
        </span>
        <p className="mt-3 font-bold">{labels.quoteTitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">{labels.quoteText}</p>
        <Link href={`/${locale}/quote`} className="link-more mt-2">
          {labels.quoteCta}
          <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
        </Link>
      </div>
    </aside>
  );
}

/** Phone and tablet: the categories as a sideways-scrolling row of chips. */
export function CategoryChips({
  locale,
  categories,
  current,
  allLabel,
}: {
  locale: string;
  categories: CategorySummary[];
  current: string | null;
  allLabel: string;
}) {
  const chip = "chip";
  return (
    <ul className="scroll-row -mx-4 px-4 pb-1 sm:-mx-6 sm:px-6 md:mx-0 md:flex-wrap md:px-0 lg:hidden">
      <li>
        <Link
          href={`/${locale}/products`}
          aria-current={current === null ? "page" : undefined}
          className={cn(chip, current === null && "chip-active")}
        >
          {allLabel}
        </Link>
      </li>
      {categories.map((c) => {
        const active = c.slug === current;
        return (
          <li key={c.slug}>
            <Link
              href={`/${locale}/products/${c.slug}`}
              aria-current={active ? "page" : undefined}
              className={cn(chip, active && "chip-active")}
            >
              <CategoryIcon name={c.icon} aria-hidden className={cn("size-4", active ? "text-on-primary" : "text-primary")} />
              {c.name}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
