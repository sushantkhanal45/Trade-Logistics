import en from "@/i18n/dictionaries/en.json";
import { site } from "@/config/site";
import { displayNumber } from "@/lib/contact-numbers";
import type { InvoiceView } from "@/lib/invoice";

// The invoice as a page that prints on one A4 sheet (FR-18). English only: it is a
// business record. Tax wording (PAN, VAT) follows site config and stays off until approved.

const npr = (paisa: number) => (paisa / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const date = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" }).format(d);

const quantity = (q: number, unit: string) => (/^\d/.test(unit) ? `${q} × ${unit}` : `${q} ${unit}`);

/** `phone` is the business number for calls from Admin → Settings, or null while none is set. */
export function InvoiceDocument({ invoice, phone }: { invoice: InvoiceView; phone: string | null }) {
  const cancelled = invoice.status === "CANCELLED";
  return (
    <article className="relative mx-auto w-full max-w-[800px] bg-card p-5 text-sm shadow-sm sm:p-10 print:max-w-none print:p-0 print:shadow-none">
      {cancelled && (
        <p role="status" className="mb-6 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-destructive">
          <span className="font-semibold">Cancelled.</span> {invoice.cancelReason}
        </p>
      )}

      <header className="flex flex-col gap-6 border-b border-border pb-6 sm:flex-row sm:justify-between">
        <div>
          <p className="text-lg font-semibold">{site.name.en}</p>
          <p className="text-muted-foreground">{site.name.ne}</p>
          <p className="mt-2">{en.footer.address}</p>
          <p>Firm registration no. {site.firmRegistration}</p>
          {site.showPan && <p>PAN {site.pan}</p>}
          {phone && <p>Phone {displayNumber(phone)}</p>}
          {site.email && <p>{site.email}</p>}
        </div>
        <div className="sm:text-right">
          <h1 className="text-2xl font-semibold tracking-tight">Invoice</h1>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 sm:justify-end">
            <dt className="text-muted-foreground">Invoice no.</dt>
            <dd className="font-mono">{invoice.invoiceNo}</dd>
            <dt className="text-muted-foreground">Date</dt>
            <dd>{date(invoice.issuedAt)}</dd>
            <dt className="text-muted-foreground">Order no.</dt>
            <dd className="font-mono">{invoice.orderNo}</dd>
          </dl>
        </div>
      </header>

      <section className="grid gap-6 border-b border-border py-6 sm:grid-cols-2">
        <div>
          <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Bill to</h2>
          <p className="mt-1 font-medium">{invoice.buyer.name}</p>
          {invoice.buyer.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
          <p>{invoice.buyer.phone}</p>
          {invoice.buyer.email && <p>{invoice.buyer.email}</p>}
        </div>
        <div>
          <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Payment</h2>
          <p className="mt-1">Paid by QR{invoice.paidAt && ` on ${date(invoice.paidAt)}`}</p>
          {invoice.transactionId && <p>Transaction ID {invoice.transactionId}</p>}
          {cancelled && <p>Refunded</p>}
        </div>
      </section>

      {/* Below sm the quantity and rate sit under the item name, so the table
          fits a phone without sideways scrolling. Print always uses full columns. */}
      <table className="mt-6 w-full text-left tabular-nums">
        <thead className="border-b border-border text-muted-foreground">
          <tr>
            <th scope="col" className="w-8 py-2 pr-2 font-medium">#</th>
            <th scope="col" className="py-2 pr-4 font-medium">Item</th>
            <th scope="col" className="hidden py-2 pr-4 text-right font-medium sm:table-cell print:table-cell">Quantity</th>
            <th scope="col" className="hidden py-2 pr-4 text-right font-medium sm:table-cell print:table-cell">Rate (NPR)</th>
            <th scope="col" className="py-2 text-right font-medium">Amount (NPR)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {invoice.items.map((item, i) => (
            <tr key={i} className="break-inside-avoid align-top">
              <td className="py-2 pr-2 text-muted-foreground">{i + 1}</td>
              <td className="py-2 pr-4">
                {item.name}
                <span className="block text-sm text-muted-foreground sm:hidden print:hidden">
                  {quantity(item.quantity, item.unit)} at {npr(item.unitPricePaisa)}
                </span>
              </td>
              <td className="hidden py-2 pr-4 text-right whitespace-nowrap sm:table-cell print:table-cell">
                {quantity(item.quantity, item.unit)}
              </td>
              <td className="hidden py-2 pr-4 text-right sm:table-cell print:table-cell">{npr(item.unitPricePaisa)}</td>
              <td className="py-2 text-right whitespace-nowrap">{npr(item.lineTotalPaisa)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-4 ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1 border-t border-border pt-4 tabular-nums">
        <dt className="text-muted-foreground">Subtotal</dt>
        <dd className="text-right">{npr(invoice.subtotalPaisa)}</dd>
        <dt className="text-muted-foreground">{invoice.chargeLabel}</dt>
        <dd className="text-right">{npr(invoice.chargePaisa)}</dd>
        <div className="col-span-2 mt-1 grid grid-cols-subgrid border-t border-border pt-2 text-base font-semibold">
          <dt>Total (NPR)</dt>
          <dd className="text-right">{npr(invoice.totalPaisa)}</dd>
        </div>
      </dl>

      <footer className="mt-10 border-t border-border pt-4 text-xs text-muted-foreground">
        <p>Prices as agreed when the order was placed. Thank you for your business.</p>
      </footer>
    </article>
  );
}
