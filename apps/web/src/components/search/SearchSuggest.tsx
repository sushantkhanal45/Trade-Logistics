"use client";

import Image from "next/image";
import type { ComponentProps } from "react";
import { ArrowUpRight, LayoutGrid, Package, Search } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { SearchSuggestions } from "@/lib/catalog";
import { formatNpr } from "@/lib/format";
import { SuggestCombobox } from "./SuggestCombobox";

export type SearchSuggestLabels = {
  searches: string;
  categories: string;
  products: string;
  /** "{q}" is replaced by what was typed. */
  seeAll: string;
  /** "{n}" is replaced by the number of suggestions, for screen readers. */
  count: string;
};

const icon = "size-4 shrink-0 text-muted-foreground";

/** The catalogue search input with suggested searches, categories and products as you type. */
export function SearchSuggest({
  locale,
  action,
  labels,
  ...input
}: Omit<ComponentProps<typeof SuggestCombobox<SearchSuggestions>>, "endpoint" | "toGroups" | "footer" | "countLabel" | "listLabel"> & {
  locale: Locale;
  /** The products page the form submits to, e.g. /en/products. */
  action: string;
  labels: SearchSuggestLabels;
}) {
  const searchHref = (text: string) => `${action}?q=${encodeURIComponent(text)}`;
  return (
    <SuggestCombobox<SearchSuggestions>
      {...input}
      endpoint={(q) => `/api/search/suggest?q=${encodeURIComponent(q)}&lang=${locale}`}
      countLabel={labels.count}
      listLabel={labels.products}
      listClassName="rounded-2xl text-[15px] shadow-[0_24px_48px_-24px_rgb(17_26_20/0.35)]"
      toGroups={(r, q) => [
        {
          label: labels.searches,
          options: r.searches.map((text) => ({
            key: `s:${text}`,
            href: searchHref(text),
            fillText: text,
            content: (
              <>
                <Search aria-hidden className={icon} strokeWidth={1.75} />
                <Completion text={text} typed={q} />
              </>
            ),
          })),
        },
        {
          label: labels.categories,
          options: r.categories.map((c) => ({
            key: `c:${c.slug}`,
            href: `/${locale}/products/${c.slug}`,
            content: (
              <>
                <LayoutGrid aria-hidden className={icon} strokeWidth={1.75} />
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
              </>
            ),
          })),
        },
        {
          label: labels.products,
          options: r.products.map((p) => ({
            key: `p:${p.id}`,
            href: `/${locale}/products/${p.categorySlug}/${p.slug}`,
            content: (
              <>
                <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted text-muted-foreground">
                  {p.imageUrl ? (
                    <Image src={p.imageUrl} alt="" fill sizes="36px" className="object-cover" />
                  ) : (
                    <Package aria-hidden className="size-4" strokeWidth={1.75} />
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                {p.price != null && (
                  <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                    {formatNpr(p.price, locale)} / {p.unit}
                  </span>
                )}
              </>
            ),
          })),
        },
      ]}
      footer={(q) => ({
        key: "all",
        href: searchHref(q),
        content: (
          <>
            <ArrowUpRight aria-hidden className="size-4 shrink-0 text-primary" strokeWidth={1.75} />
            <span className="font-semibold text-primary">{labels.seeAll.replace("{q}", q)}</span>
          </>
        ),
      })}
    />
  );
}

/** What was typed in normal weight, the suggested rest in bold, as search engines do. */
function Completion({ text, typed }: { text: string; typed: string }) {
  const lower = typed.toLowerCase();
  if (!text.startsWith(lower)) return <span className="min-w-0 flex-1 truncate">{text}</span>;
  return (
    <span className="min-w-0 flex-1 truncate">
      {text.slice(0, lower.length)}
      <strong className="font-semibold">{text.slice(lower.length)}</strong>
    </span>
  );
}
