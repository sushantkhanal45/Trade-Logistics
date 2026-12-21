import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { categorySlugs } from "@/config/site";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { getCategoryProducts } from "@/lib/catalog";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ProductCard, ProductGrid } from "@/components/product/ProductCard";

export async function generateStaticParams() {
  return categorySlugs.map((category) => ({ category }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/products/[category]">) {
  const { category } = await params;
  const data = await getCategoryProducts(category, await getLocale());
  return { title: data?.name };
}

type Props = PageProps<"/[lang]/products/[category]">;

export default function CategoryPage({ params }: Props) {
  return (
    <Suspense fallback={<CategorySkeleton />}>
      <CategoryContent params={params} />
    </Suspense>
  );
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

async function CategoryContent({ params }: { params: Props["params"] }) {
  const { category } = await params;
  const locale = await getLocale();
  const dict = await getDictionary();
  const data = await getCategoryProducts(category, locale);
  if (!data) notFound();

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
          <ProductGrid>
            {data.products.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} locale={locale} dict={dict} />
              </li>
            ))}
          </ProductGrid>
        </div>
      )}
    </div>
  );
}
