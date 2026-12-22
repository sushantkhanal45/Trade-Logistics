import Link from "next/link";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { getCategories, searchProducts } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { ProductCard, ProductGrid } from "@/components/product/ProductCard";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/products", title: dict.products.title, description: dict.products.intro });
}

export default async function ProductsPage({ searchParams }: PageProps<"/[lang]/products">) {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.products;
  const categories = await getCategories(locale);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{t.title}</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">{t.intro}</p>

      <form role="search" action={`/${locale}/products`} className="mt-8 flex max-w-xl gap-2">
        <label htmlFor="q" className="sr-only">
          {t.searchLabel}
        </label>
        <div className="relative flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.5}
          />
          <Suspense fallback={<SearchInput placeholder={t.searchPlaceholder} />}>
            <SearchInputWithValue searchParams={searchParams} placeholder={t.searchPlaceholder} />
          </Suspense>
        </div>
        <button
          type="submit"
          className="h-12 rounded-md bg-primary px-5 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover"
        >
          {t.search}
        </button>
      </form>

      <Suspense fallback={null}>
        <SearchResults searchParams={searchParams} locale={locale} dict={dict} />
      </Suspense>

      <h2 className="mt-14 text-xl font-semibold">{t.allCategories}</h2>
      <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map((c) => (
          <li key={c.slug}>
            <Link
              href={`/${locale}/products/${c.slug}`}
              className="flex items-center gap-4 rounded-lg border border-border bg-card p-4 transition-colors duration-200 hover:border-primary"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-md bg-muted text-primary">
                <CategoryIcon name={c.icon} className="size-5" />
              </span>
              <span>
                <span className="block font-medium leading-snug">{c.name}</span>
                <span className="text-sm text-muted-foreground">
                  {formatNumber(c.productCount, locale)} {t.productsCount}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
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
      className="h-12 w-full rounded-md border border-border bg-card pl-9 pr-3 outline-none focus:border-primary"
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
  return (
    <section aria-live="polite" className="mt-10">
      <h2 className="text-xl font-semibold">
        {dict.products.resultsFor} “{q}”
      </h2>
      {results.length === 0 ? (
        <p className="mt-4 text-muted-foreground">
          {dict.products.noResults}{" "}
          <Link href={`/${locale}/quote`} className="font-medium text-primary hover:underline">
            {dict.products.requestQuote}
          </Link>
        </p>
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
