import Image from "next/image";
import Link from "next/link";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MessageCircle } from "lucide-react";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { site } from "@/config/site";
import { HOME_COUNTRY, countryName } from "@/lib/countries";
import { formatInrApprox, formatNpr, formatNumber } from "@/lib/format";
import { getBuyerOrder, getPaymentQr, type BuyerOrder } from "@/lib/order";
import { getInvoiceSummary } from "@/lib/invoice";
import { whatsappLink } from "@/lib/whatsapp";
import { getContactNumbers } from "@/lib/contact";
import { mainWhatsApp } from "@/lib/contact-numbers";
import { PaymentReferenceForm } from "@/components/order/PaymentReferenceForm";
import { privatePage } from "@/lib/seo";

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
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <Suspense fallback={<p className="text-muted-foreground">{dict.checkout.loading}</p>}>
        <OrderView params={params} searchParams={searchParams} locale={locale} dict={dict} />
      </Suspense>
    </div>
  );
}

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? "");

const npr = (paisa: number, locale: Locale) => formatNpr(paisa / 100, locale);

async function OrderView({ params, searchParams, locale, dict }: Props & { locale: Locale; dict: Dictionary }) {
  // Private, per-request data (status changes, payment window): never part of a prerender.
  await io();
  const { orderNo } = await params;
  const t = (await searchParams).t;
  const order = typeof t === "string" ? await getBuyerOrder(orderNo, t) : null;
  if (!order || typeof t !== "string") notFound();
  const invoice = await getInvoiceSummary(order._id);

  const o = dict.order;
  const abroad = order.country !== HOME_COUNTRY;
  const placedOn = new Intl.DateTimeFormat(locale === "ne" ? "ne-NP" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kathmandu",
  }).format(order.createdAt);

  return (
    <>
      <p className="text-sm text-muted-foreground">
        {o.placedOn} {placedOn}
      </p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">{fill(o.title, { orderNo: order.orderNo })}</h1>
      <p className="mt-3">
        <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
          {o.status[order.status]}
        </span>
      </p>
      <p className="mt-4 max-w-2xl text-sm text-muted-foreground">{o.keepLink}</p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <NextStep order={order} token={t} locale={locale} dict={dict} />
          <Details order={order} locale={locale} dict={dict} />
        </div>
        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <Summary order={order} locale={locale} dict={dict} abroad={abroad} />
          {invoice && (
            <InvoiceLink invoice={invoice} href={`/${locale}/order/${order.orderNo}/invoice?t=${encodeURIComponent(t)}`} dict={dict} />
          )}
          <WhatsAppButton order={order} locale={locale} dict={dict} />
          <Link
            href={`/${locale}/products`}
            className="inline-flex h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            {o.continueShopping}
          </Link>
        </aside>
      </div>
    </>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-3 space-y-3 text-sm">{children}</div>
    </section>
  );
}

/** What the buyer should do now; depends on the order status. */
async function NextStep({ order, token, locale, dict }: { order: BuyerOrder; token: string; locale: Locale; dict: Dictionary }) {
  const o = dict.order;

  if (order.status === "AWAITING_CONFIRMATION") {
    return (
      <Panel title={o.awaitingTitle}>
        <p>{fill(o.awaitingText, { email: order.email ? o.awaitingEmail : "" })}</p>
      </Panel>
    );
  }

  if (order.status === "PAYMENT_SUBMITTED") {
    return (
      <Panel title={o.submittedTitle}>
        <p>{fill(o.submittedText, { transactionId: order.transactionId ?? "" })}</p>
      </Panel>
    );
  }

  if (order.status !== "PENDING_PAYMENT") return null;

  const qr = await getPaymentQr();
  const firm = site.name[locale];
  return (
    <>
      <Panel title={o.payTitle}>
        <p>
          {o.payAmount}: <strong className="text-base">{npr(order.totalPaisa, locale)}</strong>
        </p>
        {qr ? (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <Image
              src={qr.imageUrl}
              alt={fill(o.qrAlt, { firm })}
              width={220}
              height={220}
              unoptimized
              className="rounded-md border border-border bg-white p-2"
            />
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              {qr.bankName && <Row label={o.bank} value={qr.bankName} />}
              {qr.accountName && <Row label={o.accountName} value={qr.accountName} />}
              {qr.accountNumber && <Row label={o.accountNumber} value={qr.accountNumber} />}
            </dl>
          </div>
        ) : (
          <p>{o.qrMissing}</p>
        )}
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          <li>{fill(o.payRemarks, { orderNo: order.orderNo })}</li>
          <li>{fill(o.payFirm, { firm })}</li>
          <li>{fill(o.payWindow, { hours: formatNumber(site.paymentWindowHours, locale) })}</li>
          {order.country !== HOME_COUNTRY && <li>{o.payAbroad}</li>}
        </ul>
      </Panel>
      <Panel title={o.refTitle}>
        {order.rejectionReason && (
          <p role="status" className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-destructive">
            {o.payRejected} {order.rejectionReason}
          </p>
        )}
        <p className="text-muted-foreground">{o.refText}</p>
        <PaymentReferenceForm orderNo={order.orderNo} token={token} labels={o} />
      </Panel>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </>
  );
}

function Details({ order, locale, dict }: { order: BuyerOrder; locale: Locale; dict: Dictionary }) {
  const o = dict.order;
  const place = [order.address, order.city, order.region, order.postalCode].filter(Boolean).join(", ");
  return (
    <Panel title={o.detailsTitle}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <Row label={dict.checkout.name} value={order.customerName} />
        <Row label={dict.checkout.country} value={countryName(order.country, locale)} />
        <Row label={dict.checkout.fulfilmentSection} value={order.fulfilment === "PICKUP" ? o.pickup : place} />
        {order.email && <Row label={dict.checkout.email} value={order.email} />}
        {order.notes && <Row label={dict.checkout.notes} value={order.notes} />}
      </dl>
    </Panel>
  );
}

function Summary({ order, locale, dict, abroad }: { order: BuyerOrder; locale: Locale; dict: Dictionary; abroad: boolean }) {
  const o = dict.order;
  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <h2 className="text-lg font-semibold">{o.itemsTitle}</h2>
      <ul className="mt-4 divide-y divide-border text-sm">
        {order.items.map((item, i) => (
          <li key={i} className="flex justify-between gap-4 py-3">
            <span>
              {item.name}
              <span className="block text-muted-foreground">
                {formatNumber(item.quantity, locale)} × {item.unit}
              </span>
            </span>
            <span className="shrink-0 font-medium">{npr(item.lineTotalPaisa, locale)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
        <div className="flex justify-between">
          <dt>{o.subtotal}</dt>
          <dd>{npr(order.subtotalPaisa, locale)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>{o.delivery_charge}</dt>
          <dd className="text-muted-foreground">
            {order.deliveryConfirmed ? npr(order.deliveryChargePaisa, locale) : o.toConfirm}
          </dd>
        </div>
        <div className="flex justify-between text-base font-semibold">
          <dt>{order.deliveryConfirmed ? o.totalConfirmed : o.total}</dt>
          <dd>{npr(order.totalPaisa, locale)}</dd>
        </div>
        {abroad && order.country === "IN" && (
          <div className="text-right text-muted-foreground">
            <dd>{fill(dict.checkout.inrApprox, { amount: formatInrApprox(order.totalPaisa / 100, site.inrRate, locale), rate: formatNumber(site.inrRate, locale) })}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

/** FR-18: the invoice, once the payment is confirmed. A refunded order's invoice shows as cancelled. */
function InvoiceLink({
  invoice,
  href,
  dict,
}: {
  invoice: { invoiceNo: string; status: "ISSUED" | "CANCELLED" };
  href: string;
  dict: Dictionary;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-6 text-sm">
      <p className="font-semibold">{fill(dict.order.invoiceTitle, { invoiceNo: invoice.invoiceNo })}</p>
      {invoice.status === "CANCELLED" && (
        <p className="mt-1 text-muted-foreground">{fill(dict.order.invoiceCancelled, { invoiceNo: invoice.invoiceNo })}</p>
      )}
      <Link
        href={href}
        className="mt-3 inline-flex h-11 items-center rounded-md border border-border px-4 font-semibold transition-colors hover:bg-muted"
      >
        {dict.order.viewInvoice}
      </Link>
    </div>
  );
}

/** FR-15: the buyer can send the order to the business on WhatsApp with one tap. */
async function WhatsAppButton({ order, locale, dict }: { order: BuyerOrder; locale: Locale; dict: Dictionary }) {
  const o = dict.order;
  const items = order.items.map((i) => `- ${i.name}: ${formatNumber(i.quantity, locale)} × ${i.unit}`).join("\n");
  const place = [order.address, order.city, order.region, order.postalCode, countryName(order.country, locale)]
    .filter(Boolean)
    .join(", ");
  let message = fill(o.whatsappMessage, {
    orderNo: order.orderNo,
    items,
    total: npr(order.totalPaisa, locale),
    fulfilment: order.fulfilment === "PICKUP" ? o.whatsappPickup : fill(o.whatsappDelivery, { address: place }),
    name: order.customerName,
  });
  if (order.transactionId) message += `\n${fill(o.whatsappTxn, { transactionId: order.transactionId })}`;

  const href = whatsappLink(mainWhatsApp(await getContactNumbers()), message);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-whatsapp font-semibold text-foreground transition-opacity duration-200 hover:opacity-90"
    >
      <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
      {o.whatsappCta}
    </a>
  );
}
