import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { CATEGORY_PAGE_SIZE, getCategoryParams, getCategoryProducts } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ProductCard, ProductGrid } from "@/components/product/ProductCard";
import { Pagination } from "@/components/product/Pagination";
import { pageMetadata } from "@/lib/seo";

export async function generateStaticParams() {
  const params = await getCategoryParams();
  // Cache Components needs at least one param to build. With an empty database,
  // a placeholder is used; the category isn't found and the page 404s.
  return params.length > 0 ? params : [{ category: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/[lang]/products/[category]">) {
  const { category } = await params;
  const data = await getCategoryProducts(category, await getLocale());
  if (!data) return {};
  return pageMetadata({ path: `/products/${category}`, title: data.name });
}

type Props = PageProps<"/[lang]/products/[category]">;

export default function CategoryPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<CategorySkeleton />}>
      <CategoryContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

/** "?page=3" -> 3. Anything that isn't a plain positive whole number means page 1. */
function parsePage(value: string | string[] | undefined): number {
  return typeof value === "string" && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : 1;
}

function CategorySkeleton() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16" aria-busy="true">
      <div className="h-4 w-48 rounded bg-muted" />
      <div className="mt-4 h-10 w-64 rounded bg-muted" />
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 md:gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="aspect-[3/4] rounded-lg bg-muted" />
        ))}
      </div>
    </div>
  );
}

async function CategoryContent({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { category } = await params;
  const page = parsePage((await searchParams).page);
  const locale = await getLocale();
  const dict = await getDictionary();
  const data = await getCategoryProducts(category, locale, page);
  if (!data) notFound();
  // A page past the end (e.g. after products were removed) is a real 404, not an empty grid.
  if (page > data.pageCount) notFound();

  const t = dict.products;
  const pageHref = (n: number) => `/${locale}/products/${category}${n > 1 ? `?page=${n}` : ""}`;
  const from = (page - 1) * CATEGORY_PAGE_SIZE + 1;
  const to = from + data.products.length - 1;
  const num = (v: number) => formatNumber(v, locale);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <Breadcrumbs
        items={[
          { label: dict.products.home, href: `/${locale}` },
          { label: dict.products.title, href: `/${locale}/products` },
          { label: data.name },
        ]}
      />
      <h1 className="mt-4 text-3xl font-bold tracking-tight md:text-4xl">{data.name}</h1>

      {data.products.length === 0 ? (
        <p className="mt-6 text-muted-foreground">
          {dict.products.emptyCategory}{" "}
          <Link href={`/${locale}/quote`} className="font-medium text-primary hover:underline">
            {dict.products.requestQuote}
          </Link>
        </p>
      ) : (
        <div className="mt-8">
          {data.pageCount > 1 && (
            <p className="mb-4 text-sm text-muted-foreground">
              {t.showingRange
                .replace("{from}", num(from))
                .replace("{to}", num(to))
                .replace("{total}", num(data.total))}
            </p>
          )}
          <ProductGrid>
            {data.products.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} locale={locale} dict={dict} />
              </li>
            ))}
          </ProductGrid>
          <div className="mt-10">
            <Pagination page={page} pageCount={data.pageCount} href={pageHref} locale={locale} labels={t} />
          </div>
        </div>
      )}
    </div>
  );
}
