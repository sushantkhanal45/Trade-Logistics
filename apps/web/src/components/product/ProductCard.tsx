import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ProductSummary } from "@/lib/catalog";
import { formatQuantity } from "@/lib/format";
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
      className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card transition-[border-color,box-shadow] duration-200 hover:border-primary/50 hover:shadow-[0_14px_34px_-18px_rgb(15_23_42/0.3)]"
    >
      <div className="relative">
        <ProductImage src={product.imageUrl} alt={product.name} categoryIcon={product.categoryIcon} />
        {(!product.inStock || product.exportAllowed) && (
          <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
            {!product.inStock && (
              <span className="rounded-full bg-foreground/85 px-2.5 py-0.5 text-xs font-medium text-white">{t.outOfStock}</span>
            )}
            {product.exportAllowed && (
              <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-medium text-primary shadow-sm">{t.exportBadge}</span>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <h3 className="line-clamp-2 font-semibold leading-snug transition-colors duration-200 group-hover:text-primary">
          {product.name}
        </h3>
        {/* Wholesale buyers check the minimum before opening the page. */}
        {product.minQty && product.minQty > 1 && (
          <p className="mt-1 text-sm text-muted-foreground">
            {t.minOrder}: {formatQuantity(product.minQty, product.unit, locale)}
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          <PriceTag
            price={product.price}
            unit={product.unit}
            locale={locale}
            labels={{ estimated: t.estimatedPrice, askForPrice: t.askForPrice, per: t.per }}
          />
          <span
            aria-hidden
            className="hidden size-9 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors duration-200 group-hover:border-primary group-hover:bg-primary group-hover:text-on-primary sm:grid"
          >
            <ArrowUpRight className="size-4" strokeWidth={1.75} />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ children }: { children: React.ReactNode }) {
  return <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">{children}</ul>;
}
