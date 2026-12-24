import { Search } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { SearchSuggest, type SearchSuggestLabels } from "@/components/search/SearchSuggest";
import { cn } from "@/lib/utils";

/**
 * Catalogue search in the header: a plain GET form to the products page, so it works without
 * JavaScript. With JavaScript it suggests searches, categories and products as you type.
 */
export function SearchBar({
  locale,
  action,
  id,
  labels,
  suggest,
  className,
}: {
  locale: Locale;
  action: string;
  id: string;
  labels: { label: string; placeholder: string; button: string };
  suggest: SearchSuggestLabels;
  className?: string;
}) {
  return (
    <form role="search" aria-label={labels.label} action={action} className={cn("relative flex w-full items-center", className)}>
      <label htmlFor={id} className="sr-only">
        {labels.label}
      </label>
      <Search
        aria-hidden
        className="pointer-events-none absolute left-4 size-[18px] text-muted-foreground"
        strokeWidth={1.75}
      />
      <SearchSuggest
        id={id}
        locale={locale}
        action={action}
        labels={suggest}
        placeholder={labels.placeholder}
        className="h-12 w-full rounded-full border border-border bg-muted pr-28 pl-11 text-[15px] outline-none transition-[border-color,background-color,box-shadow] duration-200 placeholder:text-muted-foreground hover:border-foreground/20 focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/10"
      />
      <button
        type="submit"
        className="absolute right-1.5 h-9 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover"
      >
        {labels.button}
      </button>
    </form>
  );
}
