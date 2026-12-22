import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ProductSummary } from "@/lib/catalog";
import { ProductImage } from "./ProductImage";
import { PriceTag } from "./PriceTag";

export function ProductCard({
  product,
  locale,
  dict,
}: {
  product: ProductSummary;
  locale: Locale;
  dict: Dictionary;
}) {
  const t = dict.products;
  return (
    <Link
      href={`/${locale}/products/${product.categorySlug}/${product.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors duration-200 hover:border-primary"
    >
      <ProductImage src={product.imageUrl} alt={product.name} categoryIcon={product.categoryIcon} />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="font-medium leading-snug group-hover:text-primary">{product.name}</h3>
        <div className="mt-auto flex items-end justify-between gap-2">
          <PriceTag
            price={product.price}
            unit={product.unit}
            locale={locale}
            labels={{ estimated: t.estimatedPrice, askForPrice: t.askForPrice, per: t.per }}
          />
          {!product.inStock && (
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {t.outOfStock}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ children }: { children: React.ReactNode }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 md:gap-4">{children}</ul>
  );
}
