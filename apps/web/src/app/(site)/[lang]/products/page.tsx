import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Check, Search } from "lucide-react";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { getCategories, getCategoryProducts, searchProducts } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { ProductCard, ProductGrid } from "@/components/product/ProductCard";
import { QuoteBanner } from "@/components/product/QuoteBanner";
import { SearchSuggest, type SearchSuggestLabels } from "@/components/search/SearchSuggest";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";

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
  // First page of each category (same cache as the category pages), for a cover photo and a few names.
  const pages = await Promise.all(
    categories.map((c) => (c.productCount > 0 ? getCategoryProducts(c.slug, locale) : Promise.resolve(null))),
  );
  const previews = new Map(
    categories.map((c, i) => {
      const products = pages[i]?.products ?? [];
      return [c.slug, { cover: products.find((p) => p.imageUrl)?.imageUrl ?? null, names: products.slice(0, 3).map((p) => p.name) }];
    }),
  );

  const num = (n: number) => formatNumber(n, locale);
  const count = (n: number) => (n === 1 ? t.productOne : t.productMany).replace("{n}", num(n));
  const totalProducts = categories.reduce((sum, c) => sum + c.productCount, 0);
  // Latin headings are set tight; Devanagari needs room for vowel signs above and below.
  const headingType = locale === "ne" ? "leading-[1.35]" : "leading-tight tracking-tight";

  return (
    <>
      {/* ── Page header with search ─────────────────────────── */}
      <section className="border-b border-border bg-card">
        <div className={cn(container, "py-10 md:py-14")}>
          <Breadcrumbs items={[{ label: t.home, href: `/${locale}` }, { label: t.title }]} />
          <div className="mt-6 grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-12">
            <div className="lg:col-span-8">
              {categories.length > 0 && (
                <p className="text-sm font-semibold text-primary">
                  {count(totalProducts)}
                  <span aria-hidden className="mx-2 text-border">
                    |
                  </span>
                  {(categories.length === 1 ? t.categoryOne : t.categoryMany).replace("{n}", num(categories.length))}
                </p>
              )}
              <h1 className={cn("mt-2 text-4xl font-bold md:text-5xl", headingType)}>{t.title}</h1>
              <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{t.intro}</p>

              {/* Named after the page, so it is told apart from the header's search. */}
              <form
                role="search"
                aria-label={t.title}
                action={`/${locale}/products`}
                className="relative mt-8 flex max-w-2xl items-center gap-2 rounded-xl border border-border bg-background p-1.5 transition-[border-color,box-shadow] duration-200 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15"
              >
                <label htmlFor="q" className="sr-only">
                  {t.searchLabel}
                </label>
                <Search aria-hidden className="ml-3 size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                <Suspense fallback={<SearchInput locale={locale} labels={t.suggest} placeholder={t.searchPlaceholder} />}>
                  <SearchInputWithValue searchParams={searchParams} locale={locale} labels={t.suggest} placeholder={t.searchPlaceholder} />
                </Suspense>
                <button
                  type="submit"
                  className="inline-flex h-12 shrink-0 items-center justify-center rounded-lg bg-primary px-5 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover sm:px-7"
                >
                  {t.search}
                </button>
              </form>
            </div>

            <ul className="grid gap-3 rounded-xl bg-muted p-5 text-sm sm:grid-cols-3 lg:col-span-4 lg:grid-cols-1 lg:p-6">
              {t.headerPoints.map((point) => (
                <li key={point} className="flex items-start gap-3">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-on-primary">
                    <Check aria-hidden className="size-3" strokeWidth={3} />
                  </span>
                  <span className="font-medium">{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className={cn(container, "py-12 md:py-16")}>
        <Suspense fallback={null}>
          <SearchResults searchParams={searchParams} locale={locale} dict={dict} />
        </Suspense>

        {/* ── Categories ──────────────────────────────────────── */}
        <section aria-labelledby="all-categories">
          <h2 id="all-categories" className={cn("text-2xl font-semibold md:text-3xl", headingType)}>
            {t.browseByCategory}
          </h2>
          {categories.length > 0 ? (
            <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
              {categories.map((c) => {
                const preview = previews.get(c.slug);
                const more = c.productCount - (preview?.names.length ?? 0);
                return (
                  <li key={c.slug}>
                    <Link
                      href={`/${locale}/products/${c.slug}`}
                      className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card transition-[border-color,box-shadow] duration-200 hover:border-primary/50 hover:shadow-[0_14px_34px_-18px_rgb(15_23_42/0.3)]"
                    >
                      <span className="relative block aspect-[4/3] overflow-hidden bg-muted">
                        {preview?.cover ? (
                          <Image
                            src={preview.cover}
                            alt=""
                            fill
                            sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw"
                            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                          />
                        ) : (
                          <span className="grid size-full place-items-center text-primary/70">
                            <CategoryIcon name={c.icon} className="size-10" />
                          </span>
                        )}
                        <span className="absolute bottom-2.5 left-2.5 rounded-full bg-card/95 px-2.5 py-0.5 text-sm font-medium shadow-sm">
                          {count(c.productCount)}
                        </span>
                      </span>
                      <span className="flex flex-1 flex-col p-4">
                        <span className="flex items-start gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                            <CategoryIcon name={c.icon} className="size-[18px]" />
                          </span>
                          <span className="min-w-0 flex-1 pt-1.5 font-semibold leading-snug transition-colors duration-200 group-hover:text-primary">
                            {c.name}
                          </span>
                        </span>
                        {preview && preview.names.length > 0 && (
                          <span className="mt-3 hidden text-sm text-muted-foreground sm:line-clamp-2">
                            {preview.names.join(", ")}
                            {more > 0 && ` ${t.andMore}`}
                          </span>
                        )}
                        <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-primary">
                          {t.viewCategory}
                          <ArrowRight
                            aria-hidden
                            className="size-4 transition-transform duration-200 group-hover:translate-x-1"
                            strokeWidth={2}
                          />
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-6 rounded-lg border border-dashed border-border bg-card p-6 text-muted-foreground">
              {t.categoriesEmpty}
            </p>
          )}
        </section>

        <div className="mt-14 md:mt-20">
          <QuoteBanner href={`/${locale}/contact?topic=buying`} title={t.cantFindTitle} text={t.cantFindText} cta={t.requestQuote} />
        </div>
      </div>
    </>
  );
}

type SearchInputProps = { locale: Locale; labels: SearchSuggestLabels; placeholder: string; defaultValue?: string };

/** The search box with suggestions as you type (the form must stay `relative` for the list). */
function SearchInput({ locale, labels, placeholder, defaultValue }: SearchInputProps) {
  return (
    <SearchSuggest
      id="q"
      locale={locale}
      action={`/${locale}/products`}
      labels={labels}
      defaultValue={defaultValue}
      placeholder={placeholder}
      className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
    />
  );
}

async function SearchInputWithValue({
  searchParams,
  ...props
}: Omit<SearchInputProps, "defaultValue"> & { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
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
    <section aria-live="polite" className="mb-14">
      <h2 className="text-2xl font-semibold tracking-tight">
        {t.resultsFor} “{q}”{" "}
        <span className="text-base font-normal text-muted-foreground">
          ({(results.length === 1 ? t.productOne : t.productMany).replace("{n}", formatNumber(results.length, locale))})
        </span>
      </h2>
      {results.length === 0 ? (
        <div className="mt-6 flex flex-col items-start gap-4 rounded-lg border border-dashed border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-muted-foreground">{t.noResults}</p>
          <Link
            href={`/${locale}/contact?topic=buying`}
            className="inline-flex h-11 shrink-0 items-center rounded-md border border-border px-5 font-semibold transition-colors duration-200 hover:border-primary hover:text-primary"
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
