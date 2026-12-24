import Link from "next/link";
import { Suspense } from "react";
import { LayoutGrid } from "lucide-react";
import { notFound } from "next/navigation";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { CATEGORY_PAGE_SIZE, getCategories, getCategoryParams, getCategoryProducts } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ProductCard, ProductGrid } from "@/components/product/ProductCard";
import { Pagination } from "@/components/product/Pagination";
import { QuoteBanner } from "@/components/product/QuoteBanner";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { CategorySheet } from "@/components/product/CategorySheet";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";

export async function generateStaticParams() {
  const params = await getCategoryParams();
  // Cache Components needs at least one param to build. With an empty database,
  // a placeholder is used; the category isn't found and the page 404s.
  return params.length > 0 ? params : [{ category: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/[lang]/products/[category]">) {
  const { category } = await params;
  const data = await getCategoryProducts(category, await getLocale());
  // Here, before the page streams, so search engines get a real 404 rather than a 200.
  if (!data) notFound();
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
    <div aria-busy="true">
      <div className="border-b border-border bg-card">
        <div className="shell py-10 md:py-12">
          <div className="h-4 w-48 rounded bg-muted" />
          <div className="mt-6 h-10 w-72 rounded bg-muted" />
          <div className="mt-3 h-4 w-32 rounded bg-muted" />
          <div className="mt-8 flex gap-2">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="h-10 w-32 shrink-0 rounded-full bg-muted" />
            ))}
          </div>
        </div>
      </div>
      <div className="shell mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="aspect-square animate-pulse bg-muted" />
            <div className="space-y-2 p-4">
              <div className="h-4 w-3/4 rounded bg-muted" />
              <div className="h-5 w-1/2 rounded bg-muted" />
            </div>
          </div>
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
  const [data, categories] = await Promise.all([getCategoryProducts(category, locale, page), getCategories(locale)]);
  if (!data) notFound();
  // A page past the end (e.g. after products were removed) is a real 404, not an empty grid.
  if (page > data.pageCount) notFound();

  const t = dict.products;
  const pageHref = (n: number) => `/${locale}/products/${category}${n > 1 ? `?page=${n}` : ""}`;
  const from = (page - 1) * CATEGORY_PAGE_SIZE + 1;
  const to = from + data.products.length - 1;
  const num = (v: number) => formatNumber(v, locale);

  const icon = categories.find((c) => c.slug === category)?.icon ?? data.products[0]?.categoryIcon;
  // Latin headings are set tight; Devanagari needs room for vowel signs above and below.
  const headingType = locale === "ne" ? "leading-[1.35]" : "leading-tight tracking-tight";
  const chip =
    "inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors duration-200";
  const countLabel = (data.total === 1 ? t.productOne : t.productMany).replace("{n}", num(data.total));

  return (
    <>
      <section className="border-b border-border bg-card">
        <div className="shell pt-10 md:pt-12">
          <Breadcrumbs
            items={[
              { label: dict.products.home, href: `/${locale}` },
              { label: dict.products.title, href: `/${locale}/products` },
              { label: data.name },
            ]}
          />
          <div className="mt-6 flex items-center gap-4 md:gap-5">
            <span className="hidden size-16 shrink-0 place-items-center rounded-xl bg-primary text-on-primary shadow-[0_14px_30px_-16px_rgb(4_120_87/0.7)] sm:grid">
              <CategoryIcon name={icon} className="size-8" />
            </span>
            <div className="min-w-0">
              <h1 className={cn("text-3xl font-bold text-balance md:text-4xl", headingType)}>{data.name}</h1>
              <p className="mt-1 text-muted-foreground">
                {data.pageCount > 1
                  ? t.showingRange.replace("{from}", num(from)).replace("{to}", num(to)).replace("{total}", num(data.total))
                  : countLabel}
              </p>
            </div>
          </div>

          {/* Jump between categories without going back: a picker sheet on phones, chips from tablet width. */}
          {categories.length > 1 && (
            <div className="mt-6 pb-5 md:hidden">
              <CategorySheet
                allHref={`/${locale}/products`}
                categories={categories.map((c) => ({
                  href: `/${locale}/products/${c.slug}`,
                  name: c.name,
                  icon: c.icon,
                  count: (c.productCount === 1 ? t.productOne : t.productMany).replace("{n}", num(c.productCount)),
                  current: c.slug === category,
                }))}
                labels={{ category: t.category, title: t.browseByCategory, all: t.allCategories, close: dict.whatsapp.close }}
              />
            </div>
          )}
          {categories.length > 1 && (
            <nav aria-label={t.allCategories} className="mt-8 hidden md:block">
              <ul className="flex flex-wrap gap-2 pb-6">
                <li className="shrink-0">
                  <Link
                    href={`/${locale}/products`}
                    className={cn(chip, "border-border bg-background hover:border-primary hover:text-primary")}
                  >
                    <LayoutGrid aria-hidden className="size-4 text-primary" strokeWidth={1.75} />
                    {t.allCategories}
                  </Link>
                </li>
                {categories.map((c) => {
                  const current = c.slug === category;
                  return (
                    <li key={c.slug} className="shrink-0">
                      <Link
                        href={`/${locale}/products/${c.slug}`}
                        aria-current={current ? "page" : undefined}
                        className={cn(
                          chip,
                          current
                            ? "border-primary bg-primary text-on-primary"
                            : "border-border bg-background hover:border-primary hover:text-primary",
                        )}
                      >
                        <CategoryIcon name={c.icon} className={cn("size-4", current ? "text-on-primary" : "text-primary")} />
                        {c.name}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
          {categories.length <= 1 && <div className="pb-10 md:pb-12" />}
        </div>
      </section>

      <div className="shell py-10 md:py-14">
        {data.products.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-card p-6 text-muted-foreground">
            {dict.products.emptyCategory}
          </p>
        ) : (
          <>
            {/* Product cards are h3s; this keeps the outline h1 > h2 > h3 for screen readers. */}
            <h2 className="sr-only">{dict.products.title}</h2>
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
          </>
        )}

        <div className="mt-14">
          <QuoteBanner href={`/${locale}/contact?topic=buying`} title={t.cantFindTitle} text={t.cantFindText} cta={t.requestQuote} />
        </div>
      </div>
    </>
  );
}
