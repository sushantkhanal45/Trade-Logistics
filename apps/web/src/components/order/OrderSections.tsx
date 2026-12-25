import Image from "next/image";
import Link from "next/link";
import {
  Bookmark,
  CheckCircle2,
  Clock,
  FileText,
  Hourglass,
  Info,
  MessageCircle,
  ReceiptText,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { site } from "@/config/site";
import { HOME_COUNTRY, countryName } from "@/lib/countries";
import { formatInrApprox, formatNepalDateTime, formatNpr, formatNumber, formatQuantity } from "@/lib/format";
import { getPaymentQr, type BuyerOrder } from "@/lib/order";
import { whatsappLink } from "@/lib/whatsapp";
import { getContactNumbers } from "@/lib/contact";
import { mainWhatsApp } from "@/lib/contact-numbers";
import { cn } from "@/lib/utils";
import { PaymentReferenceForm } from "./PaymentReferenceForm";
import { CopyButton } from "./CopyButton";
import { formatDay } from "@/lib/calendar-day";

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? "");

const npr = (paisa: number, locale: Locale) => formatNpr(paisa / 100, locale);

type Status = BuyerOrder["status"];

const WAITING: Status[] = ["AWAITING_CONFIRMATION", "PENDING_PAYMENT", "PAYMENT_SUBMITTED"];
const ENDED: Status[] = ["CANCELLED", "REFUNDED"];

/** Where the order is on Cart → Details → Pay → Confirm; null when it was cancelled or refunded. */
export function stepForStatus(status: Status): number | null {
  if (ENDED.includes(status)) return null;
  if (status === "AWAITING_CONFIRMATION" || status === "PENDING_PAYMENT") return 2;
  return 3;
}

/** Status in words plus an icon, so colour is never the only signal. */
export function OrderStatusPill({ status, label }: { status: Status; label: string }) {
  const [Icon, tone]: [LucideIcon, string] = WAITING.includes(status)
    ? [Clock, "border-border bg-card text-foreground"]
    : ENDED.includes(status)
      ? [XCircle, "border-destructive/30 bg-destructive/5 text-destructive"]
      : [CheckCircle2, "border-primary/30 bg-primary/10 text-primary"];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold", tone)}>
      <Icon aria-hidden className="size-4" strokeWidth={2} />
      {label}
    </span>
  );
}

/** The link is the only key to the order (no buyer login), so it is said plainly near the top. */
export function KeepLinkNote({ dict }: { dict: Dictionary }) {
  return (
    <p className="flex items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-sm">
      <Bookmark aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={2} />
      <span>
        <span className="font-semibold">{dict.order.keepLinkTitle}.</span>{" "}
        <span className="text-muted-foreground">{dict.order.keepLink}</span>
      </span>
    </p>
  );
}

function Panel({ title, icon: Icon, children, className }: { title: string; icon?: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-border bg-card p-5 md:p-6", className)}>
      <h2 className="flex items-center gap-2.5 text-lg font-semibold">
        {Icon && <Icon aria-hidden className="size-5 text-primary" strokeWidth={1.75} />}
        {title}
      </h2>
      <div className="mt-4 space-y-4 text-sm">{children}</div>
    </section>
  );
}

/** What the buyer should do now; depends on the order status. */
export async function NextStep({
  order,
  token,
  locale,
  dict,
  overdue,
}: {
  order: BuyerOrder;
  token: string;
  locale: Locale;
  dict: Dictionary;
  /** Waiting for payment past its deadline. */
  overdue: boolean;
}) {
  const o = dict.order;

  if (order.status === "AWAITING_CONFIRMATION") {
    return (
      <Panel title={o.awaitingTitle} icon={Hourglass}>
        <p className="text-base leading-relaxed">{fill(o.awaitingText, { email: order.email ? o.awaitingEmail : "" })}</p>
      </Panel>
    );
  }

  if (order.status === "PAYMENT_SUBMITTED") {
    return (
      <Panel title={o.submittedTitle} icon={Hourglass}>
        <p className="text-base leading-relaxed">{fill(o.submittedText, { transactionId: order.transactionId ?? "" })}</p>
      </Panel>
    );
  }

  if (order.status !== "PENDING_PAYMENT") return null;

  const refPanel = (
    <Panel title={o.refTitle} icon={ReceiptText}>
      {order.rejectionReason && (
        <p role="status" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-destructive">
          {o.payRejected} {order.rejectionReason}
        </p>
      )}
      <p className="text-muted-foreground">{o.refText}</p>
      <PaymentReferenceForm orderNo={order.orderNo} token={token} labels={o} />
    </Panel>
  );

  if (overdue) {
    // No QR: the total may no longer hold. A buyer who paid in time can still send the ID.
    return (
      <>
        <Panel title={o.expiredTitle} icon={Clock}>
          <p className="text-base leading-relaxed">
            {fill(o.expiredText, { deadline: formatNepalDateTime(order.expiresAt!, locale) })}
          </p>
          <div className="mt-5 max-w-sm">
            {/* Without a WhatsApp number set, the contact page still offers the other ways in. */}
            {(await WhatsAppButton({ order, locale, dict, overdue: true })) ?? (
              <Link href={`/${locale}/contact`} className="btn btn-outline w-full">
                {o.expiredContactCta}
              </Link>
            )}
          </div>
        </Panel>
        {refPanel}
      </>
    );
  }

  const qr = await getPaymentQr();
  const firm = site.name[locale];
  const copyLabels = { copy: o.copy, copied: o.copied, failed: o.copyFailed };
  const steps = [
    o.payScan,
    fill(o.payFirm, { firm }),
    fill(o.payRemarks, { orderNo: order.orderNo }),
    o.payEnterRef,
  ];

  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border bg-primary/5 px-5 py-5 md:px-6">
          <div>
            <h2 className="text-lg font-semibold">{o.payTitle}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{o.payAmount}</p>
            <p className="text-3xl font-bold tabular-nums tracking-tight md:text-4xl">{npr(order.totalPaisa, locale)}</p>
          </div>
          <div className="text-sm">
            <p className="text-muted-foreground">{o.orderNumber}</p>
            <p className="mt-0.5 flex items-center gap-2">
              <span className="font-mono font-semibold">{order.orderNo}</span>
              <CopyButton value={order.orderNo} labels={copyLabels} />
            </p>
          </div>
        </div>

        <div className="grid gap-6 p-5 md:grid-cols-[240px_1fr] md:gap-8 md:p-6">
          {/* The QR, as large as a phone camera needs, with the account it pays into. */}
          <div className="flex flex-col items-center gap-4">
            {qr ? (
              <>
                <Image
                  src={qr.imageUrl}
                  alt={fill(o.qrAlt, { firm })}
                  width={240}
                  height={240}
                  unoptimized
                  className="w-full max-w-60 rounded-lg border border-border bg-white p-3"
                />
                <dl className="w-full space-y-2 text-sm">
                  {qr.bankName && <AccountRow label={o.bank} value={qr.bankName} />}
                  {qr.accountName && <AccountRow label={o.accountName} value={qr.accountName} />}
                  {qr.accountNumber && (
                    <AccountRow
                      label={o.accountNumber}
                      value={qr.accountNumber}
                      extra={<CopyButton value={qr.accountNumber} labels={copyLabels} className="mt-1" />}
                    />
                  )}
                </dl>
              </>
            ) : (
              <p className="flex w-full items-start gap-2.5 rounded-lg bg-muted p-4 text-sm">
                <MessageCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={2} />
                {o.qrMissing}
              </p>
            )}
          </div>

          <div>
            <h3 className="font-semibold">{o.payHow}</h3>
            <ol className="mt-3 space-y-3">
              {steps.map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-on-primary">
                    {formatNumber(i + 1, locale)}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
            <p className="mt-5 flex items-start gap-2 text-sm text-muted-foreground">
              <Clock aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
              {order.expiresAt
                ? fill(o.payBy, { deadline: formatNepalDateTime(order.expiresAt, locale) })
                : null}
            </p>
            {order.country !== HOME_COUNTRY && (
              <p className="mt-3 flex items-start gap-2.5 rounded-lg bg-primary/5 px-4 py-3 text-sm">
                <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={2} />
                {o.payAbroad}
              </p>
            )}
          </div>
        </div>
      </section>

      {refPanel}
    </>
  );
}

function AccountRow({ label, value, extra }: { label: string; value: string; extra?: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">
        {value}
        {extra && <span className="block">{extra}</span>}
      </dd>
    </div>
  );
}

export function Details({ order, locale, dict }: { order: BuyerOrder; locale: Locale; dict: Dictionary }) {
  const o = dict.order;
  const place = [order.address, order.city, order.region, order.postalCode].filter(Boolean).join(", ");
  const rows: [string, string][] = [
    [dict.checkout.name, order.customerName],
    [dict.checkout.country, countryName(order.country, locale)],
    [dict.checkout.fulfilmentSection, order.fulfilment === "PICKUP" ? o.pickup : place],
  ];
  if (order.email) rows.push([dict.checkout.email, order.email]);
  if (order.preferredDate) rows.push([o.preferredDate, formatDay(order.preferredDate, locale)]);
  if (order.notes) rows.push([dict.checkout.notes, order.notes]);

  return (
    <Panel title={o.detailsTitle}>
      <dl className="divide-y divide-border">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[11rem_1fr] sm:gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="break-words font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

/**
 * Items and totals. Once an invoice exists the amounts are final, so delivery shows the figure the
 * invoice uses (the confirmed charge, or nothing charged) instead of "to be confirmed".
 */
export function Summary({
  order,
  locale,
  dict,
  invoiced = false,
}: {
  order: BuyerOrder;
  locale: Locale;
  dict: Dictionary;
  invoiced?: boolean;
}) {
  const final = order.deliveryConfirmed || invoiced;
  const o = dict.order;
  return (
    <section className="rounded-2xl border border-border bg-card p-5 md:p-6">
      <h2 className="text-lg font-semibold">{o.itemsTitle}</h2>
      <ul className="mt-3 divide-y divide-border text-sm">
        {order.items.map((item, i) => (
          <li key={i} className="flex justify-between gap-4 py-3">
            <span className="min-w-0">
              <span className="font-medium">{item.name}</span>
              <span className="block text-muted-foreground">
                {formatQuantity(item.quantity, item.unit, locale)}
              </span>
            </span>
            <span className="shrink-0 font-medium tabular-nums">{npr(item.lineTotalPaisa, locale)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-2 border-t border-border pt-4 text-sm">
        <div className="flex justify-between gap-4">
          <dt>{o.subtotal}</dt>
          <dd className="tabular-nums">{npr(order.subtotalPaisa, locale)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>{o.delivery_charge}</dt>
          <dd className="text-muted-foreground">
            {final ? npr(order.deliveryChargePaisa ?? 0, locale) : o.toConfirm}
          </dd>
        </div>
      </dl>
      <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-border pt-4">
        <p className="font-semibold">{final ? o.totalConfirmed : o.total}</p>
        <p className="text-2xl font-bold tabular-nums">{npr(order.totalPaisa, locale)}</p>
      </div>
      {order.country === "IN" && (
        <p className="mt-1 text-right text-sm text-muted-foreground">
          {fill(dict.checkout.inrApprox, {
            amount: formatInrApprox(order.totalPaisa / 100, site.inrRate, locale),
            rate: formatNumber(site.inrRate, locale),
          })}
        </p>
      )}
    </section>
  );
}

/** FR-18: the invoice, once the payment is confirmed. A refunded order's invoice shows as cancelled. */
export function InvoiceLink({
  invoice,
  href,
  dict,
}: {
  invoice: { invoiceNo: string; status: "ISSUED" | "CANCELLED" };
  href: string;
  dict: Dictionary;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
        <FileText aria-hidden className="size-5" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold">{fill(dict.order.invoiceTitle, { invoiceNo: invoice.invoiceNo })}</p>
        {invoice.status === "CANCELLED" && (
          <p className="text-muted-foreground">{fill(dict.order.invoiceCancelled, { invoiceNo: invoice.invoiceNo })}</p>
        )}
      </div>
      <Link
        href={href}
        data-fab-avoid
        className="btn btn-outline shrink-0 text-sm"
      >
        {dict.order.viewInvoice}
      </Link>
    </div>
  );
}

/** FR-15: the buyer can send the order to the business on WhatsApp with one tap. */
export async function WhatsAppButton({
  order,
  locale,
  dict,
  overdue = false,
}: {
  order: BuyerOrder;
  locale: Locale;
  dict: Dictionary;
  /** Asks whether the buyer can still pay, instead of sending the order. */
  overdue?: boolean;
}) {
  const o = dict.order;
  const items = order.items.map((i) => `- ${i.name}: ${formatQuantity(i.quantity, i.unit, locale)}`).join("\n");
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
  if (overdue) message += `\n${o.whatsappExpired}`;

  const href = whatsappLink(mainWhatsApp(await getContactNumbers()), message);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-fab-avoid
      className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-whatsapp font-semibold text-foreground transition-opacity duration-200 hover:opacity-90"
    >
      <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
      {overdue ? o.expiredCta : o.whatsappCta}
    </a>
  );
}
