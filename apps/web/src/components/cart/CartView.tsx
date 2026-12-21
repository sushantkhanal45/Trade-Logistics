"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Trash2 } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { ProductSummary } from "@/lib/catalog";
import { formatNpr } from "@/lib/format";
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
  checkoutSoon: string;
  unavailable: string;
  loading: string;
  quoteInstead: string;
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
    return <p className="mt-8 text-muted-foreground">{t.loading}</p>;
  }

  if (items.length === 0) {
    return (
      <div className="mt-8 rounded-lg border border-border bg-card p-8 text-center">
        <p className="text-muted-foreground">{t.empty}</p>
        <Link
          href={`/${locale}/products`}
          className="mt-4 inline-flex h-11 items-center rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover"
        >
          {t.browse}
        </Link>
      </div>
    );
  }

  const lines = items.map((item) => {
    const product = products?.get(item.productId);
    const sellable = Boolean(product?.cartAllowed && product.price !== null);
    return { item, product, sellable, total: sellable ? product!.price! * item.quantity : 0 };
  });
  const subtotal = lines.reduce((sum, l) => sum + l.total, 0);

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {lines.map(({ item, product, sellable, total }) => (
          <li key={item.productId} className="flex gap-4 p-4">
            <ProductImage
              src={product?.imageUrl ?? null}
              alt={product?.name ?? ""}
              categorySlug={product?.categorySlug ?? ""}
              className="size-20 shrink-0 rounded-md"
              sizes="80px"
            />
            <div className="flex flex-1 flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  {product ? (
                    <Link
                      href={`/${locale}/products/${product.categorySlug}/${product.slug}`}
                      className="font-medium hover:text-primary"
                    >
                      {product.name}
                    </Link>
                  ) : (
                    <span className="font-medium text-muted-foreground">—</span>
                  )}
                  {sellable ? (
                    <p className="text-sm text-muted-foreground">
                      {formatNpr(product!.price!, locale)} {t.per} {product!.unit}
                    </p>
                  ) : (
                    <p className="text-sm text-destructive">{t.unavailable}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => remove(item.productId)}
                  aria-label={t.remove}
                  className="grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <Trash2 aria-hidden className="size-4" strokeWidth={1.5} />
                </button>
              </div>
              {sellable && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <QuantityStepper
                    value={item.quantity}
                    min={Math.max(1, Math.ceil(product!.minQty ?? 1))}
                    onChange={(q) => setQuantity(item.productId, q)}
                    labels={t}
                  />
                  <p className="font-semibold">{formatNpr(total, locale)}</p>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>

      <aside className="h-fit rounded-lg border border-border bg-card p-6 lg:sticky lg:top-24">
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-medium">{t.subtotal}</p>
          <p className="text-2xl font-semibold">{formatNpr(subtotal, locale)}</p>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{t.deliveryNote}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t.estimateNote}</p>
        <button
          type="button"
          disabled
          aria-describedby="checkout-soon"
          className="mt-6 h-12 w-full rounded-md bg-accent font-semibold text-on-accent opacity-60"
        >
          {t.checkout}
        </button>
        <p id="checkout-soon" className="mt-2 text-center text-xs text-muted-foreground">
          {t.checkoutSoon}
        </p>
        <Link
          href={`/${locale}/quote?from=cart`}
          className="mt-4 block text-center text-sm font-medium text-primary hover:underline"
        >
          {t.quoteInstead}
        </Link>
      </aside>
    </div>
  );
}
