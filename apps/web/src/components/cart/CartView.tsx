"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, ShoppingCart, Trash2 } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { ProductSummary } from "@/lib/catalog";
import { formatNpr, formatNumber } from "@/lib/format";
import { toast } from "sonner";
import { UNDO_MS } from "@/lib/toast";
import { useCart, type CartItem } from "@/store/cart";
import { getCartProducts } from "@/actions/cart";
import { ProductImage } from "@/components/product/ProductImage";
import { QuantityStepper } from "./QuantityStepper";
import { EstimateCard } from "./EstimateCard";
import type { Estimate, EstimateText } from "./estimate";

type Labels = EstimateText & {
  estimateFor: string;
  priceOnRequestNote: string;
  shareTitle: string;
  shareText: string;
  shareWhatsApp: string;
  download: string;
  downloading: string;
  downloadedToast: string;
  downloadFailed: string;
  sendForm: string;
  sendFormHint: string;
  downloadShort: string;
  sendFormShort: string;
  showLines: string;
  hideLines: string;
  title: string;
  empty: string;
  browse: string;
  remove: string;
  item: string;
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
  clearAll: string;
  clearedToast: string;
  removedToast: string;
  undo: string;
  noAccount: string;
  per: string;
  decrease: string;
  increase: string;
  quantity: string;
};

const subscribe = () => () => {};

export function CartView({
  locale,
  labels: t,
  firmName,
  address,
  whatsappNumber,
}: {
  locale: Locale;
  labels: Labels;
  firmName: string;
  address: string;
  whatsappNumber: string | null;
}) {
  const items = useCart((s) => s.items);
  const setQuantity = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);
  const clear = useCart((s) => s.clear);
  const putBack = useCart((s) => s.putBack);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);

  /** Nothing asks first: the toast's Undo brings the lines back after a stray tap. */
  const undoToast = (message: string, lines: { item: CartItem; index: number }[]) =>
    toast.success(message, { duration: UNDO_MS, action: { label: t.undo, onClick: () => putBack(lines) } });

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
      <div className="mt-8 flex flex-col items-center rounded-2xl border border-border bg-card px-6 py-14 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-primary/10 text-primary">
          <ShoppingCart aria-hidden className="size-7" strokeWidth={1.5} />
        </span>
        <p className="mt-5 text-lg font-semibold">{t.empty}</p>
        <Link href={`/${locale}/products`} className="btn btn-primary btn-lg mt-6">
          {t.browse}
          <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
        </Link>
        {/* A plain link, not a second big button: the sentence is long and must wrap on phones. */}
        <Link
          href={`/${locale}/contact?topic=buying`}
          className="link-more mt-3 max-w-xs justify-center text-center leading-snug text-balance"
        >
          {t.quoteInstead}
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
  // Only say "prices are estimates" when at least one priced item is an estimate.
  const priced = lines.filter((l) => l.sellable);
  const allReal = priced.length > 0 && priced.every((l) => l.product!.realPrice);
  // Products, not units: matches the count on the header cart button.
  const count = items.length;
  const countLabel = (count === 1 ? t.itemOne : t.itemMany).replace("{n}", formatNumber(count, locale));

  // Products that still exist: priced ones with their amount, the rest as "price on request".
  const estimate: Estimate = {
    locale,
    firmName,
    address,
    date: new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date()),
    lines: lines.flatMap(({ item, product, sellable, total }) =>
      product
        ? [{ name: product.name, unit: product.unit, quantity: item.quantity, rate: sellable ? product.price : null, amount: total }]
        : [],
    ),
    total: subtotal,
    text: t,
  };

  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
      <section aria-label={t.title} className="surface overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          <p className="font-semibold">{countLabel}</p>
          <Link href={`/${locale}/products`} className="link-more text-sm">
            <ArrowLeft aria-hidden className="size-4" strokeWidth={2} />
            {t.continueShopping}
          </Link>
        </div>

        <ul className="divide-y divide-border">
          {lines.map(({ item, product, sellable, total }) => {
            const stepper = sellable && (
              <QuantityStepper
                compact
                value={item.quantity}
                min={Math.max(1, Math.ceil(product!.minQty ?? 1))}
                onChange={(q) => setQuantity(item.productId, q)}
                labels={t}
              />
            );
            const amount = sellable && <p className="font-semibold whitespace-nowrap tabular-nums">{formatNpr(total, locale)}</p>;
            return (
              <li key={item.productId} className="flex items-start gap-3 px-4 py-3 sm:items-center sm:gap-4 sm:px-5">
                <ProductImage
                  src={product?.imageUrl ?? null}
                  alt={product?.name ?? ""}
                  categoryIcon={product?.categoryIcon}
                  className="size-14 shrink-0 rounded-lg border border-border"
                  sizes="56px"
                />
                <div className="min-w-0 flex-1">
                  {product ? (
                    <Link
                      href={`/${locale}/products/${product.categorySlug}/${product.slug}`}
                      className="line-clamp-2 py-0.5 font-medium leading-snug hover:text-primary sm:line-clamp-1"
                    >
                      {product.name}
                    </Link>
                  ) : (
                    <span className="font-medium text-muted-foreground">—</span>
                  )}
                  {sellable ? (
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {formatNpr(product!.price!, locale)} {t.per} {product!.unit}
                    </p>
                  ) : product ? (
                    <p className="text-sm text-muted-foreground">{t.priceOnRequestNote}</p>
                  ) : (
                    <p className="text-sm text-destructive">{t.unavailable}</p>
                  )}
                  {/* Phones: quantity and amount under the name. */}
                  {sellable && (
                    <div className="mt-2 flex items-center justify-between gap-2 sm:hidden">
                      {stepper}
                      {amount}
                    </div>
                  )}
                </div>
                {sellable && <div className="hidden sm:block">{stepper}</div>}
                <div className="hidden w-28 text-right sm:block">{amount}</div>
                <button
                  type="button"
                  data-fab-avoid
                  onClick={() => {
                    remove(item.productId);
                    undoToast(
                      t.removedToast.replace("{name}", () => product?.name ?? t.item),
                      [{ item, index: items.indexOf(item) }],
                    );
                  }}
                  aria-label={`${t.remove}: ${product?.name ?? ""}`}
                  className="-mr-2 grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors duration-200 hover:bg-destructive/5 hover:text-destructive sm:size-10"
                >
                  <Trash2 aria-hidden className="size-[18px]" strokeWidth={1.5} />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="flex min-h-14 flex-wrap items-center justify-end gap-2 border-t border-border px-4 py-2 sm:px-5">
          <button
            type="button"
            onClick={() => {
              clear();
              undoToast(t.clearedToast, items.map((item, index) => ({ item, index })));
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-destructive px-4 text-sm font-semibold text-white transition-colors duration-200 hover:bg-destructive/90"
          >
            <Trash2 aria-hidden className="size-4" strokeWidth={2} />
            {t.clearAll}
          </button>
        </div>

        <p className="border-t border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground sm:px-5">
          {t.deliveryNote}
          {!allReal && ` ${t.estimateNote}`}
        </p>
      </section>

      <aside aria-labelledby="estimate-title" className="lg:sticky lg:top-[calc(var(--header-h,8rem)+1rem)] lg:transition-[top] lg:duration-200">
        <EstimateCard
          estimate={estimate}
          labels={t}
          whatsappNumber={whatsappNumber}
          formHref={`/${locale}/contact?topic=buying&from=cart`}
          checkout={subtotal > 0 ? { href: `/${locale}/checkout`, label: t.checkout, note: t.noAccount } : null}
        />
      </aside>
    </div>
  );
}

/** Same shape as the loaded cart, so nothing jumps when the products arrive. */
function CartSkeleton({ label }: { label: string }) {
  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8" aria-busy="true">
      <p className="sr-only">{label}</p>
      <div className="surface divide-y divide-border">
        <div className="h-12" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-3">
            <div className="size-14 shrink-0 animate-pulse rounded-lg bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/2 rounded bg-muted" />
              <div className="h-3 w-1/3 rounded bg-muted" />
            </div>
            <div className="hidden h-9 w-28 rounded-full bg-muted sm:block" />
          </div>
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
    </div>
  );
}
