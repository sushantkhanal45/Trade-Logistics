import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Search } from "lucide-react";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { getCategories, searchProducts } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { CategoryChips, CategorySidebar } from "@/components/product/CategorySidebar";
import { ProductCard, ProductGrid } from "@/components/product/ProductCard";
import { QuoteBanner } from "@/components/product/QuoteBanner";
import { pageMetadata } from "@/lib/seo";
import { SearchSuggest, type SearchSuggestLabels } from "@/components/search/SearchSuggest";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/products", title: dict.products.title, description: dict.products.intro });
}

const container = "shell";

export default async function ProductsPage({ searchParams }: PageProps<"/[lang]/products">) {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.products;
  const categories = await getCategories(locale);
  const count = (n: number) => (n === 1 ? t.productOne : t.productMany).replace("{n}", formatNumber(n, locale));

  const sidebarLabels = {
    all: t.allCategories,
    quoteTitle: t.cantFindTitle,
    quoteText: t.cantFindText,
    quoteCta: t.requestQuote,
  };

  return (
    <div className={`${container} pt-6`}>
      <Breadcrumbs items={[{ label: t.home, href: `/${locale}` }, { label: t.title }]} />
      <div className="mt-3 grid gap-4 md:mt-4 lg:gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)]">
        <CategorySidebar
          locale={locale}
          categories={categories}
          current={null}
          count={count}
          num={(n) => formatNumber(n, locale)}
          labels={sidebarLabels}
        />

        <div className="min-w-0 space-y-6 md:space-y-8">
          {/* ── Page header with search ─────────────────────────── */}
          <section className="surface p-4 sm:p-6 xl:p-8">
            <h1 className="heading-page">{t.title}</h1>
            <p className="mt-2 max-w-2xl text-muted-foreground">{t.intro}</p>

            <form role="search" action={`/${locale}/products`} className="mt-6 flex max-w-2xl flex-col gap-2 sm:flex-row">
              <label htmlFor="q" className="sr-only">
                {t.searchLabel}
              </label>
              <div className="relative flex-1">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
                  strokeWidth={1.75}
                />
                <Suspense fallback={<SearchInput locale={locale} labels={t.suggest} placeholder={t.searchPlaceholder} />}>
                  <SearchInputWithValue searchParams={searchParams} locale={locale} labels={t.suggest} placeholder={t.searchPlaceholder} />
                </Suspense>
              </div>
              <button
                type="submit"
                className="btn btn-primary btn-lg"
              >
                {t.search}
              </button>
            </form>

            {categories.length > 0 && (
              <div className="mt-5">
                <CategoryChips locale={locale} categories={categories} current={null} allLabel={t.allCategories} />
              </div>
            )}
          </section>

          <Suspense fallback={null}>
            <SearchResults searchParams={searchParams} locale={locale} dict={dict} />
          </Suspense>

          {/* ── Categories ──────────────────────────────────────── */}
          <section aria-labelledby="all-categories">
            <h2 id="all-categories" className="heading-section">
              {t.browseByCategory}
            </h2>
            {categories.length > 0 ? (
              <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">
                {categories.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={`/${locale}/products/${c.slug}`}
                      className="group flex h-full items-center gap-4 surface p-4 transition-[border-color,box-shadow] duration-200 hover:border-primary/40 hover:shadow-(--shadow-lift) md:p-5"
                    >
                      <span className="icon-well size-12 sm:size-14">
                        <CategoryIcon name={c.icon} className="size-6" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block leading-snug font-semibold group-hover:text-primary">{c.name}</span>
                        <span className="text-sm text-muted-foreground">{count(c.productCount)}</span>
                      </span>
                      <ArrowRight
                        aria-hidden
                        className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary"
                        strokeWidth={1.75}
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-5 surface border-dashed p-6 text-muted-foreground">
                {t.categoriesEmpty}
              </p>
            )}
          </section>

          <div className="lg:hidden">
            <QuoteBanner href={`/${locale}/quote`} title={t.cantFindTitle} text={t.cantFindText} cta={t.requestQuote} />
          </div>
        </div>
      </div>
    </div>
  );
}

type SearchInputProps = { locale: Locale; labels: SearchSuggestLabels; placeholder: string; defaultValue?: string };

function SearchInput({ locale, labels, placeholder, defaultValue }: SearchInputProps) {
  return (
    <SearchSuggest
      id="q"
      locale={locale}
      action={`/${locale}/products`}
      labels={labels}
      defaultValue={defaultValue}
      placeholder={placeholder}
      className="h-12 w-full rounded-full border border-border bg-muted pl-12 pr-4 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/10"
    />
  );
}

async function SearchInputWithValue({
  searchParams,
  ...props
}: Omit<SearchInputProps, "defaultValue"> & {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const q = (await searchParams).q;
  return <SearchInput {...props} defaultValue={typeof q === "string" ? q : ""} />;
}

async function SearchResults({
  searchParams,
  locale,
  dict,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  locale: Locale;
  dict: Dictionary;
}) {
  const raw = (await searchParams).q;
  const q = typeof raw === "string" ? raw.trim().slice(0, 80) : "";
  if (!q) return null;

  const results = await searchProducts(q, locale);
  const t = dict.products;
  return (
    <section aria-live="polite">
      <h2 className="text-2xl">
        {t.resultsFor} “{q}”{" "}
        <span className="text-base font-normal text-muted-foreground">
          ({(results.length === 1 ? t.productOne : t.productMany).replace("{n}", formatNumber(results.length, locale))})
        </span>
      </h2>
      {results.length === 0 ? (
        <div className="mt-6 flex flex-col items-start gap-4 surface border-dashed p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-muted-foreground">{t.noResults}</p>
          <Link
            href={`/${locale}/quote`}
            className="btn btn-outline shrink-0"
          >
            {t.requestQuote}
          </Link>
        </div>
      ) : (
        <div className="mt-6">
          <ProductGrid>
            {results.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} locale={locale} dict={dict} />
              </li>
            ))}
          </ProductGrid>
        </div>
      )}
    </section>
  );
}
