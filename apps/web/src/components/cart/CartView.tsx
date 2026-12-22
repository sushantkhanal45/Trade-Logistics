"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, ShoppingCart, Trash2 } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { ProductSummary } from "@/lib/catalog";
import { formatNpr, formatNumber } from "@/lib/format";
import { useCart } from "@/store/cart";
import { getCartProducts } from "@/actions/cart";
import { ProductImage } from "@/components/product/ProductImage";
import { QuantityStepper } from "./QuantityStepper";

type Labels = {
  title: string;
  empty: string;
  browse: string;
  remove: string;
  subtotal: string;
  deliveryNote: string;
  estimateNote: string;
  checkout: string;
  unavailable: string;
  loading: string;
  quoteInstead: string;
  summaryTitle: string;
  itemOne: string;
  itemMany: string;
  continueShopping: string;
  noAccount: string;
  per: string;
  decrease: string;
  increase: string;
  quantity: string;
};

const subscribe = () => () => {};

export function CartView({ locale, labels: t }: { locale: Locale; labels: Labels }) {
  const items = useCart((s) => s.items);
  const setQuantity = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);

  const ids = useMemo(() => items.map((i) => i.productId).sort().join(","), [items]);
  const [products, setProducts] = useState<Map<string, ProductSummary> | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    getCartProducts({ ids: ids ? ids.split(",") : [], locale }).then((list) => {
      if (!cancelled) setProducts(new Map(list.map((p) => [p.id, p])));
    });
    return () => {
      cancelled = true;
    };
  }, [hydrated, ids, locale]);

  if (!hydrated || (items.length > 0 && products === null)) {
    return <CartSkeleton label={t.loading} />;
  }

  if (items.length === 0) {
    return (
      <div className="mt-8 flex flex-col items-center rounded-xl border border-border bg-card px-6 py-14 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-primary/10 text-primary">
          <ShoppingCart aria-hidden className="size-7" strokeWidth={1.5} />
        </span>
        <p className="mt-5 text-lg font-semibold">{t.empty}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href={`/${locale}/products`}
            className="inline-flex h-12 items-center gap-2 rounded-md bg-primary px-6 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover"
          >
            {t.browse}
            <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
          </Link>
          <Link
            href={`/${locale}/quote`}
            className="inline-flex h-12 items-center rounded-md border border-border px-6 font-semibold transition-colors duration-200 hover:border-primary hover:text-primary"
          >
            {t.quoteInstead}
          </Link>
        </div>
      </div>
    );
  }

  const lines = items.map((item) => {
    const product = products?.get(item.productId);
    const sellable = Boolean(product?.cartAllowed && product.price !== null);
    return { item, product, sellable, total: sellable ? product!.price! * item.quantity : 0 };
  });
  const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
  // Products, not units: matches the count on the header cart button.
  const count = items.length;
  const countLabel = (count === 1 ? t.itemOne : t.itemMany).replace("{n}", formatNumber(count, locale));

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px] lg:items-start">
      <div>
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {lines.map(({ item, product, sellable, total }) => (
            <li key={item.productId} className="flex gap-4 p-4 sm:gap-5 sm:p-5">
              <ProductImage
                src={product?.imageUrl ?? null}
                alt={product?.name ?? ""}
                categoryIcon={product?.categoryIcon}
                className="size-20 shrink-0 rounded-lg border border-border sm:size-24"
                sizes="96px"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {product ? (
                      <Link
                        href={`/${locale}/products/${product.categorySlug}/${product.slug}`}
                        className="font-semibold leading-snug hover:text-primary"
                      >
                        {product.name}
                      </Link>
                    ) : (
                      <span className="font-semibold text-muted-foreground">—</span>
                    )}
                    {sellable ? (
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {formatNpr(product!.price!, locale)} {t.per} {product!.unit}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-sm text-destructive">{t.unavailable}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(item.productId)}
                    aria-label={t.remove}
                    className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors duration-200 hover:bg-destructive/5 hover:text-destructive"
                  >
                    <Trash2 aria-hidden className="size-[18px]" strokeWidth={1.5} />
                  </button>
                </div>
                {sellable && (
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                    <QuantityStepper
                      value={item.quantity}
                      min={Math.max(1, Math.ceil(product!.minQty ?? 1))}
                      onChange={(q) => setQuantity(item.productId, q)}
                      labels={t}
                    />
                    <p className="text-lg font-semibold tabular-nums">{formatNpr(total, locale)}</p>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
        <Link
          href={`/${locale}/products`}
          className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft aria-hidden className="size-4" strokeWidth={2} />
          {t.continueShopping}
        </Link>
      </div>

      <aside className="rounded-xl border border-border bg-card p-6 lg:sticky lg:top-24">
        <h2 className="text-lg font-semibold">{t.summaryTitle}</h2>
        <p className="text-sm text-muted-foreground">{countLabel}</p>
        <div className="mt-5 flex items-baseline justify-between gap-4 border-t border-border pt-5">
          <p className="font-medium">{t.subtotal}</p>
          <p className="text-2xl font-bold tabular-nums">{formatNpr(subtotal, locale)}</p>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{t.deliveryNote}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t.estimateNote}</p>
        {subtotal > 0 && (
          <Link
            href={`/${locale}/checkout`}
            className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-md bg-accent font-semibold text-on-accent transition-colors duration-200 hover:bg-accent-hover"
          >
            {t.checkout}
            <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
          </Link>
        )}
        <p className="mt-3 text-center text-xs text-muted-foreground">{t.noAccount}</p>
        <Link
          href={`/${locale}/quote?from=cart`}
          className="mt-4 flex min-h-11 items-center justify-center border-t border-border pt-4 text-center text-sm font-medium text-primary hover:underline"
        >
          {t.quoteInstead}
        </Link>
      </aside>
    </div>
  );
}

/** Same shape as the loaded cart, so nothing jumps when the products arrive. */
function CartSkeleton({ label }: { label: string }) {
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]" aria-busy="true">
      <p className="sr-only">{label}</p>
      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {[0, 1].map((i) => (
          <div key={i} className="flex gap-5 p-5">
            <div className="size-24 shrink-0 animate-pulse rounded-lg bg-muted" />
            <div className="flex-1 space-y-3">
              <div className="h-4 w-2/3 rounded bg-muted" />
              <div className="h-3 w-1/3 rounded bg-muted" />
              <div className="h-11 w-36 rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-xl border border-border bg-card" />
    </div>
  );
}
