import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Search } from "lucide-react";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { getCategories, searchProducts } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { ProductCard, ProductGrid } from "@/components/product/ProductCard";
import { QuoteBanner } from "@/components/product/QuoteBanner";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/products", title: dict.products.title, description: dict.products.intro });
}

const container = "mx-auto max-w-[1200px] px-4 md:px-6";

export default async function ProductsPage({ searchParams }: PageProps<"/[lang]/products">) {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.products;
  const categories = await getCategories(locale);
  const count = (n: number) => (n === 1 ? t.productOne : t.productMany).replace("{n}", formatNumber(n, locale));

  return (
    <>
      {/* ── Page header with search ─────────────────────────── */}
      <section className="border-b border-border bg-card">
        <div className={`${container} py-10 md:py-14`}>
          <Breadcrumbs items={[{ label: t.home, href: `/${locale}` }, { label: t.title }]} />
          <h1 className="mt-4 text-3xl font-bold tracking-tight md:text-5xl">{t.title}</h1>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{t.intro}</p>

          <form role="search" action={`/${locale}/products`} className="mt-8 flex max-w-2xl flex-col gap-2 sm:flex-row">
            <label htmlFor="q" className="sr-only">
              {t.searchLabel}
            </label>
            <div className="relative flex-1">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.75}
              />
              <Suspense fallback={<SearchInput placeholder={t.searchPlaceholder} />}>
                <SearchInputWithValue searchParams={searchParams} placeholder={t.searchPlaceholder} />
              </Suspense>
            </div>
            <button
              type="submit"
              className="h-13 rounded-md bg-primary px-7 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover"
            >
              {t.search}
            </button>
          </form>

          {/* Category shortcuts: one tap from the search box. Scrolls sideways on phones. */}
          {categories.length > 0 && (
            <ul className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden">
              {categories.map((c) => (
                <li key={c.slug} className="shrink-0">
                  <Link
                    href={`/${locale}/products/${c.slug}`}
                    className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-background px-3.5 text-sm transition-colors duration-200 hover:border-primary hover:text-primary"
                  >
                    <CategoryIcon name={c.icon} className="size-4 text-primary" />
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <div className={`${container} py-12 md:py-16`}>
        <Suspense fallback={null}>
          <SearchResults searchParams={searchParams} locale={locale} dict={dict} />
        </Suspense>

        {/* ── Categories ──────────────────────────────────────── */}
        <section aria-labelledby="all-categories">
          <h2 id="all-categories" className="text-2xl font-semibold tracking-tight">
            {t.browseByCategory}
          </h2>
          {categories.length > 0 ? (
            <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-3">
              {categories.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/${locale}/products/${c.slug}`}
                    className="group flex h-full items-center gap-4 rounded-lg border border-border bg-card p-4 transition-[border-color,box-shadow] duration-200 hover:border-primary/50 hover:shadow-[0_14px_34px_-18px_rgb(15_23_42/0.3)] md:p-5"
                  >
                    <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <CategoryIcon name={c.icon} className="size-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-snug group-hover:text-primary">{c.name}</span>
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
            <p className="mt-6 rounded-lg border border-dashed border-border bg-card p-6 text-muted-foreground">
              {t.categoriesEmpty}
            </p>
          )}
        </section>

        <div className="mt-14">
          <QuoteBanner href={`/${locale}/quote`} title={t.cantFindTitle} text={t.cantFindText} cta={t.requestQuote} />
        </div>
      </div>
    </>
  );
}

function SearchInput({ placeholder, defaultValue }: { placeholder: string; defaultValue?: string }) {
  return (
    <input
      id="q"
      name="q"
      type="search"
      defaultValue={defaultValue}
      placeholder={placeholder}
      className="h-13 w-full rounded-md border border-border bg-background pl-12 pr-4 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
    />
  );
}

async function SearchInputWithValue({
  searchParams,
  placeholder,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  placeholder: string;
}) {
  const q = (await searchParams).q;
  return <SearchInput placeholder={placeholder} defaultValue={typeof q === "string" ? q : ""} />;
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
            href={`/${locale}/quote`}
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
