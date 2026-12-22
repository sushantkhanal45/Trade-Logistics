import Image from "next/image";
import en from "@/i18n/dictionaries/en.json";
import { LOGO_SRC } from "@/components/layout/Logo";
import { site } from "@/config/site";
import type { InvoiceView } from "@/lib/invoice";
import { displayNumber } from "@/lib/contact-numbers";

// The invoice as a page that prints on one A4 sheet (FR-18). English only: it is a
// business record. Tax wording (PAN, VAT) follows site config and stays off until approved.

const npr = (paisa: number) => (paisa / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const date = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" }).format(d);

const quantity = (q: number, unit: string) => (/^\d/.test(unit) ? `${q} × ${unit}` : `${q} ${unit}`);

const label = "text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase";

/** `phoneNumber` is the business number for calls from Admin → Settings, or null while none is set. */
export function InvoiceDocument({ invoice, phoneNumber }: { invoice: InvoiceView; phoneNumber: string | null }) {
  const cancelled = invoice.status === "CANCELLED";
  const phone = phoneNumber ? displayNumber(phoneNumber) : "";

  return (
    <article className="relative mx-auto w-full max-w-[820px] overflow-hidden rounded-xl border border-border bg-card text-sm shadow-sm [print-color-adjust:exact] print:max-w-none print:rounded-none print:border-0 print:shadow-none">
      {/* Brand rule along the top edge. */}
      <div aria-hidden className="h-1.5 bg-primary" />

      {cancelled && (
        <p
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[24deg] rounded-lg border-4 border-destructive/25 px-6 py-2 text-6xl font-bold tracking-[0.2em] text-destructive/20 select-none sm:text-7xl"
        >
          CANCELLED
        </p>
      )}

      <div className="p-5 sm:p-10 print:px-0 print:pt-6 print:pb-0">
        {cancelled && (
          <p role="status" className="mb-6 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-destructive">
            <span className="font-semibold">This invoice is cancelled.</span> {invoice.cancelReason}
          </p>
        )}

        <header className="flex flex-col gap-8 sm:flex-row print:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-3.5">
            <Image src={LOGO_SRC} alt="" width={256} height={256} loading="eager" className="size-16 shrink-0" />
            <div>
              <p className="text-base leading-snug font-bold">{site.name.en}</p>
              <p className="text-muted-foreground">{site.name.ne}</p>
              <div className="mt-3 space-y-0.5 text-[13px] leading-relaxed text-muted-foreground">
                <p>{en.footer.address}</p>
                <p>Firm registration no. {site.firmRegistration}</p>
                {site.showPan && <p>PAN {site.pan}</p>}
                {(phone || site.email) && <p>{[phone, site.email].filter(Boolean).join(" · ")}</p>}
              </div>
            </div>
          </div>

          <div className="sm:text-right print:text-right">
            <div className="flex items-center gap-3 sm:justify-end print:justify-end">
              <h1 className="text-3xl font-bold tracking-tight">Invoice</h1>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  cancelled ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
                }`}
              >
                {cancelled ? "Cancelled" : "Paid"}
              </span>
            </div>
            <dl className="mt-4 grid grid-cols-[auto_auto] gap-x-5 gap-y-1.5 text-[13px] sm:justify-end print:justify-end">
              <dt className="text-muted-foreground">Invoice no.</dt>
              <dd className="font-mono font-semibold">{invoice.invoiceNo}</dd>
              <dt className="text-muted-foreground">Date</dt>
              <dd className="font-medium">{date(invoice.issuedAt)}</dd>
              <dt className="text-muted-foreground">Order no.</dt>
              <dd className="font-mono">{invoice.orderNo}</dd>
            </dl>
          </div>
        </header>

        <section className="mt-8 grid gap-3 sm:grid-cols-2 print:mt-6 print:grid-cols-2">
          <div className="rounded-lg bg-muted px-4 py-3.5 print:py-3">
            <h2 className={label}>Bill to</h2>
            <p className="mt-1.5 font-semibold">{invoice.buyer.name}</p>
            <div className="mt-0.5 space-y-0.5 text-[13px] leading-relaxed print:leading-snug">
              {invoice.buyer.lines.map((l) => (
                <p key={l}>{l}</p>
              ))}
              <p>{invoice.buyer.phone}</p>
              {invoice.buyer.email && <p>{invoice.buyer.email}</p>}
            </div>
          </div>
          <div className="rounded-lg bg-muted px-4 py-3.5 print:py-3">
            <h2 className={label}>Payment</h2>
            <p className="mt-1.5 font-semibold">Paid by QR{invoice.paidAt && ` on ${date(invoice.paidAt)}`}</p>
            <div className="mt-0.5 space-y-0.5 text-[13px] leading-relaxed print:leading-snug">
              {invoice.transactionId && (
                <p>
                  Transaction ID <span className="font-mono">{invoice.transactionId}</span>
                </p>
              )}
              {cancelled && <p>Refunded</p>}
            </div>
          </div>
        </section>

        {/* Below sm the quantity and rate sit under the item name, so the table
            fits a phone without sideways scrolling. Print always uses full columns. */}
        <table className="mt-8 print:mt-6 w-full text-left tabular-nums">
          <thead>
            <tr className="border-b-2 border-foreground/80">
              <th scope="col" className={`w-8 py-2.5 pr-2 ${label}`}>#</th>
              <th scope="col" className={`py-2.5 pr-4 ${label}`}>Item</th>
              <th scope="col" className={`hidden py-2.5 pr-4 text-right sm:table-cell print:table-cell ${label}`}>
                Quantity
              </th>
              <th scope="col" className={`hidden py-2.5 pr-4 text-right sm:table-cell print:table-cell ${label}`}>
                Rate (NPR)
              </th>
              <th scope="col" className={`py-2.5 text-right ${label}`}>Amount (NPR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {invoice.items.map((item, i) => (
              <tr key={i} className="break-inside-avoid align-top">
                <td className="py-3 pr-2 text-muted-foreground print:py-1.5">{i + 1}</td>
                <td className="py-3 pr-4 font-medium print:py-1.5">
                  {item.name}
                  <span className="block text-[13px] font-normal text-muted-foreground sm:hidden print:hidden">
                    {quantity(item.quantity, item.unit)} at {npr(item.unitPricePaisa)}
                  </span>
                </td>
                <td className="hidden py-3 pr-4 text-right whitespace-nowrap sm:table-cell print:table-cell print:py-1.5">
                  {quantity(item.quantity, item.unit)}
                </td>
                <td className="hidden py-3 pr-4 text-right sm:table-cell print:table-cell print:py-1.5">{npr(item.unitPricePaisa)}</td>
                <td className="py-3 text-right font-medium whitespace-nowrap print:py-1.5">{npr(item.lineTotalPaisa)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-2 flex justify-end border-t border-border pt-4">
          <dl className="grid w-full max-w-[320px] grid-cols-[1fr_auto] gap-x-6 gap-y-2 tabular-nums">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="text-right">{npr(invoice.subtotalPaisa)}</dd>
            <dt className="text-muted-foreground">{invoice.chargeLabel}</dt>
            <dd className="text-right">{npr(invoice.chargePaisa)}</dd>
            <div className="col-span-2 mt-2 grid grid-cols-subgrid items-baseline rounded-lg bg-primary/8 px-4 py-3 print:bg-primary/10">
              <dt className="font-semibold">Total (NPR)</dt>
              <dd className="text-right text-lg font-bold">{npr(invoice.totalPaisa)}</dd>
            </div>
          </dl>
        </div>

        <footer className="mt-12 print:mt-8 flex flex-col gap-1 border-t border-border pt-4 text-xs text-muted-foreground sm:flex-row sm:justify-between">
          <p>Prices as agreed when the order was placed. Thank you for your business.</p>
          <p className="font-medium text-foreground/70">{site.name.en}</p>
        </footer>
      </div>
    </article>
  );
}
