import Link from "next/link";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { getBuyerOrder } from "@/lib/order";
import { getInvoiceSummary } from "@/lib/invoice";
import { formatNepalDateTime } from "@/lib/format";
import { isPaymentOverdue } from "@/lib/payment-window";
import { privatePage } from "@/lib/seo";
import { CheckoutSteps } from "@/components/cart/CheckoutSteps";
import {
  Details,
  InvoiceLink,
  KeepLinkNote,
  NextStep,
  OrderStatusPill,
  Summary,
  WhatsAppButton,
  stepForStatus,
} from "@/components/order/OrderSections";

type Props = {
  params: Promise<{ orderNo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata() {
  const dict = await getDictionary();
  // The URL carries the access token: keep it out of search engines and Referer headers.
  return { title: dict.order.metaTitle, ...privatePage, referrer: "no-referrer" as const };
}

/** The buyer's private order page (FR-13, FR-14, FR-19). There is no login: the token in the link is the key. */
export default async function OrderPage({ params, searchParams }: Props) {
  const locale = await getLocale();
  const dict = await getDictionary();

  return (
    <div className="shell py-6 md:py-10">
      <Suspense fallback={<OrderSkeleton label={dict.checkout.loading} />}>
        <OrderView params={params} searchParams={searchParams} locale={locale} dict={dict} />
      </Suspense>
    </div>
  );
}

function OrderSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true">
      <p className="sr-only">{label}</p>
      <div className="h-4 w-40 rounded bg-muted" />
      <div className="mt-3 h-10 w-80 max-w-full rounded bg-muted" />
      <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="h-96 animate-pulse rounded-2xl border border-border bg-card" />
        <div className="h-72 animate-pulse rounded-2xl border border-border bg-card" />
      </div>
    </div>
  );
}

async function OrderView({ params, searchParams, locale, dict }: Props & { locale: Locale; dict: Dictionary }) {
  // Private, per-request data (status changes, payment window): never part of a prerender.
  await io();
  const { orderNo } = await params;
  const t = (await searchParams).t;
  const order = typeof t === "string" ? await getBuyerOrder(orderNo, t) : null;
  if (!order || typeof t !== "string") notFound();
  const invoice = await getInvoiceSummary(order._id);

  const o = dict.order;
  const placedOn = formatNepalDateTime(order.createdAt, locale);
  // Past the deadline the QR is withdrawn; the buyer asks on WhatsApp instead (PRD FR-14).
  const overdue = isPaymentOverdue(order.status, order.expiresAt);
  const step = stepForStatus(order.status);

  return (
    <>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            {o.placedOn} {placedOn}
          </p>
          {/* The order number never breaks across lines. */}
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl">
            {o.title.split("{orderNo}")[0]}
            <span className="whitespace-nowrap">{order.orderNo}</span>
            {o.title.split("{orderNo}")[1]}
          </h1>
          <p className="mt-3">
            <OrderStatusPill status={order.status} label={overdue ? o.statusOverdue : o.status[order.status]} />
          </p>
        </div>
        {step !== null && <CheckoutSteps steps={dict.cart.steps} current={step} label={dict.cart.stepsLabel} />}
      </div>

      <div className="mt-6">
        <KeepLinkNote dict={dict} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start lg:gap-8">
        <div className="space-y-6">
          <NextStep order={order} token={t} locale={locale} dict={dict} overdue={overdue} />
          <Details order={order} locale={locale} dict={dict} />
        </div>
        <aside aria-label={dict.order.itemsTitle} className="space-y-4 lg:sticky lg:top-[calc(var(--header-h,8rem)+1rem)] lg:transition-[top] lg:duration-200">
          <Summary order={order} locale={locale} dict={dict} invoiced={Boolean(invoice)} />
          {invoice && (
            <InvoiceLink invoice={invoice} href={`/${locale}/order/${order.orderNo}/invoice?t=${encodeURIComponent(t)}`} dict={dict} />
          )}
          {!overdue && <WhatsAppButton order={order} locale={locale} dict={dict} />}
          <Link
            href={`/${locale}/products`}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeft aria-hidden className="size-4" strokeWidth={2} />
            {o.continueShopping}
          </Link>
        </aside>
      </div>
    </>
  );
}
