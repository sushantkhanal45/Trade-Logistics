import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ProductSummary } from "@/lib/catalog";
import { formatQuantity } from "@/lib/format";
import { ProductImage } from "./ProductImage";
import { PriceTag } from "./PriceTag";
import { CardAddToCart } from "@/components/cart/CardAddToCart";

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
  const href = `/${locale}/products/${product.categorySlug}/${product.slug}`;
  return (
    // The title link stretches over the whole card (its ::after), so the card still opens the
    // product; the add button sits above that layer and adds without leaving the list.
    <article className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card transition-[border-color,box-shadow] duration-200 hover:border-primary/50 hover:shadow-[0_14px_34px_-18px_rgb(15_23_42/0.3)] has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring">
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
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug sm:text-base transition-colors duration-200 group-hover:text-primary">
          <Link href={href} className="outline-none after:absolute after:inset-0 after:content-['']">
            {product.name}
          </Link>
        </h3>
        {/* Wholesale buyers check the minimum before opening the page. */}
        {product.minQty && product.minQty > 1 && (
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {t.minOrder}: {formatQuantity(product.minQty, product.unit, locale)}
          </p>
        )}
        <div className="mt-auto pt-3 sm:pt-4">
          <PriceTag
            price={product.price}
            real={product.realPrice}
            unit={product.unit}
            locale={locale}
            labels={{ estimated: t.estimatedPrice, price: t.price, askForPrice: t.askForPrice, per: t.per }}
          />
        </div>
        <div className="mt-2.5 sm:mt-3">
          {product.cartAllowed ? (
            <div className="relative z-10">
              <CardAddToCart
                productId={product.id}
                name={product.name}
                quantity={Math.max(1, Math.ceil(product.minQty ?? 1))}
                cartHref={`/${locale}/cart`}
                labels={{ add: t.add, added: t.added, addedToast: t.addedToast, viewCart: t.viewCart }}
              />
            </div>
          ) : (
            // Not orderable from the list (no price, out of stock or quote only): the card opens the product.
            <span
              aria-hidden
              className="btn btn-outline btn-sm h-auto min-h-11 w-full gap-1.5 px-2 text-center text-[13px] leading-tight whitespace-normal sm:gap-2 sm:px-3 sm:text-[15px] group-hover:border-primary group-hover:text-primary"
            >
              {t.details}
              <ArrowRight className="hidden size-4 shrink-0 sm:block" strokeWidth={1.75} />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ children }: { children: React.ReactNode }) {
  return <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">{children}</ul>;
}
