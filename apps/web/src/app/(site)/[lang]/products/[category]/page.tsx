import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { CATEGORY_PAGE_SIZE, getCategories, getCategoryParams, getCategoryProducts } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ProductCard, ProductGrid } from "@/components/product/ProductCard";
import { Pagination } from "@/components/product/Pagination";
import { QuoteBanner } from "@/components/product/QuoteBanner";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { CategoryChips, CategorySidebar } from "@/components/product/CategorySidebar";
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
    <div aria-busy="true" className="shell pt-4 md:pt-6">
      <div className="h-4 w-48 rounded bg-muted" />
      <div className="mt-3 grid gap-4 md:mt-4 lg:gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="hidden h-96 surface lg:block" />
        <div className="space-y-6">
          <div className="h-28 surface" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="surface p-3">
                <div className="aspect-square animate-pulse rounded-xl bg-muted" />
                <div className="space-y-2 pt-3">
                  <div className="h-4 w-3/4 rounded bg-muted" />
                  <div className="h-5 w-1/2 rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

async function CategoryContent({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { category } = await params;
  const page = parsePage((await searchParams).page);
  const locale = await getLocale();
  const dict = await getDictionary();
  const [data, categories] = await Promise.all([getCategoryProducts(category, locale, page), getCategories(locale)]);
  if (!data) notFound();
  // A page past the end (e.g. after products were removed) is a real 404, not an empty grid.
  if (page > data.pageCount) notFound();

  const t = dict.products;
  const pageHref = (n: number) => `/${locale}/products/${category}${n > 1 ? `?page=${n}` : ""}`;
  const from = (page - 1) * CATEGORY_PAGE_SIZE + 1;
  const to = from + data.products.length - 1;
  const num = (v: number) => formatNumber(v, locale);

  const icon = data.products[0]?.categoryIcon;
  const countLabel = (data.total === 1 ? t.productOne : t.productMany).replace("{n}", num(data.total));

  const count = (n: number) => (n === 1 ? t.productOne : t.productMany).replace("{n}", num(n));

  return (
    <div className="shell pt-4 md:pt-6">
      <Breadcrumbs
        items={[
          { label: dict.products.home, href: `/${locale}` },
          { label: dict.products.title, href: `/${locale}/products` },
          { label: data.name },
        ]}
      />
      <div className="mt-3 grid gap-4 md:mt-4 lg:gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)]">
        <CategorySidebar
          locale={locale}
          categories={categories}
          current={category}
          count={count}
          num={num}
          labels={{ all: t.allCategories, quoteTitle: t.cantFindTitle, quoteText: t.cantFindText, quoteCta: t.requestQuote }}
        />

        <div className="min-w-0 space-y-6">
          <section className="surface p-4 sm:p-6 xl:p-7">
            <div className="flex items-center gap-4">
              {icon && (
                <span className="icon-well hidden size-14 sm:grid">
                  <CategoryIcon name={icon} className="size-7" />
                </span>
              )}
              <div>
                <h1 className="heading-page">{data.name}</h1>
                <p className="mt-1 text-muted-foreground">
                  {data.pageCount > 1
                    ? t.showingRange.replace("{from}", num(from)).replace("{to}", num(to)).replace("{total}", num(data.total))
                    : countLabel}
                </p>
              </div>
            </div>
            <div className="mt-5 lg:hidden">
              <CategoryChips locale={locale} categories={categories} current={category} allLabel={t.allCategories} />
            </div>
          </section>

          {data.products.length === 0 ? (
            <p className="surface border-dashed p-6 text-muted-foreground">
              {dict.products.emptyCategory}
            </p>
          ) : (
            <>
              <ProductGrid>
                {data.products.map((p) => (
                  <li key={p.id}>
                    <ProductCard product={p} locale={locale} dict={dict} />
                  </li>
                ))}
              </ProductGrid>
              <Pagination page={page} pageCount={data.pageCount} href={pageHref} locale={locale} labels={t} />
            </>
          )}

          <div className="lg:hidden">
            <QuoteBanner href={`/${locale}/quote`} title={t.cantFindTitle} text={t.cantFindText} cta={t.requestQuote} />
          </div>
        </div>
      </div>
    </div>
  );
}
