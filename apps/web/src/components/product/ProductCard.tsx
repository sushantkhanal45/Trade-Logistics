import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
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
      className="group flex h-full flex-col surface lift p-2.5 sm:p-3"
    >
      <div className="relative">
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          categoryIcon={product.categoryIcon}
          className="rounded-xl"
        />
        {(!product.inStock || product.exportAllowed) && (
          <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
            {!product.inStock && (
              <span className="rounded-full bg-foreground/85 px-2.5 py-0.5 text-xs font-semibold text-white">{t.outOfStock}</span>
            )}
            {product.exportAllowed && (
              <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-on-primary">{t.exportBadge}</span>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col px-1.5 pt-3 pb-1 sm:px-2">
        <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold tracking-normal transition-colors duration-200 group-hover:text-primary">
          {product.name}
        </h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <PriceTag
            price={product.price}
            unit={product.unit}
            locale={locale}
            labels={{ estimated: t.estimatedPrice, askForPrice: t.askForPrice, per: t.per }}
          />
          <span
            aria-hidden
            className="hidden size-9 shrink-0 place-items-center rounded-full bg-muted text-foreground transition-colors duration-200 group-hover:bg-primary group-hover:text-on-primary sm:grid"
          >
            <ArrowUpRight className="size-4" strokeWidth={1.75} />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ children }: { children: React.ReactNode }) {
  return <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-4">{children}</ul>;
}
