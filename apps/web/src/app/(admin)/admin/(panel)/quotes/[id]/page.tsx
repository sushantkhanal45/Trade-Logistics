import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { updateQuoteStatus } from "@/actions/admin/quotes";
import { getQuote, type QuoteActivity } from "@/lib/admin/quotes";
import { formatDateTime, formatQuantity } from "@/lib/admin/format";
import { buttonClass } from "@/components/admin/form";
import { BackLink } from "@/components/admin/BackLink";
import { LEAD_STATUS_LABELS, LeadStatusBadge } from "@/components/admin/LeadStatusBadge";
import { QuoteStatusForm } from "@/components/admin/QuoteStatusForm";
import { cn } from "@/lib/utils";

export const metadata = { title: "Quote request | Admin" };

export default async function QuotePage({ params }: PageProps<"/admin/quotes/[id]">) {
  const { id } = await params;
  const quote = await getQuote(id);
  if (!quote) notFound();

  // Mobiles are stored as the bare 10-digit Nepal number.
  const intl = `977${quote.mobile}`;
  const greeting = `Namaste ${quote.name}, this is about your quote request ${quote.refNo}.`;

  return (
    <div className="max-w-[1100px]">
      <BackLink href="/admin/quotes">Quote requests</BackLink>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">{quote.name}</h1>
        <LeadStatusBadge status={quote.status} />
      </div>
      <p className="mt-1 text-muted-foreground">
        <span className="font-mono text-sm">{quote.refNo}</span> · received {formatDateTime(quote.createdAt)}
      </p>

      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_340px] xl:items-start">
        <div className="flex flex-col gap-6">
          <Section title="Customer">
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Detail label="Name">{quote.name}</Detail>
              <Detail label="Business">{quote.businessName ?? <Missing />}</Detail>
              <Detail label="Mobile">
                <span className="tabular-nums">{quote.mobile}</span>
              </Detail>
              <Detail label="Email">{quote.email ?? <Missing />}</Detail>
              <Detail label="Deliver to" className="sm:col-span-2">
                {quote.deliveryLocation ?? <Missing />}
              </Detail>
            </dl>
            <div className="mt-5 flex flex-wrap gap-2">
              <a href={`tel:+${intl}`} className={buttonClass.outline}>
                <Phone aria-hidden className="size-4" strokeWidth={1.75} />
                Call
              </a>
              <a
                href={`https://wa.me/${intl}?text=${encodeURIComponent(greeting)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass.outline}
              >
                <MessageCircle aria-hidden className="size-4 text-whatsapp" strokeWidth={1.75} />
                WhatsApp
              </a>
              {quote.email && (
                <a
                  href={`mailto:${quote.email}?subject=${encodeURIComponent(`Your quote request ${quote.refNo}`)}`}
                  className={buttonClass.outline}
                >
                  <Mail aria-hidden className="size-4" strokeWidth={1.75} />
                  Email
                </a>
              )}
            </div>
          </Section>

          <Section title={`Items (${quote.items.length})`} flush>
            <table className="w-full text-left text-sm">
              <thead className="border-y border-border text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Product</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Quantity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {quote.items.map((item, i) => (
                  <tr key={i}>
                    <td className="px-5 py-3">
                      {item.productId ? (
                        <Link href={`/admin/products/${item.productId}`} className="font-medium hover:text-primary hover:underline">
                          {item.name}
                        </Link>
                      ) : (
                        <>
                          <span className="font-medium">{item.name}</span>
                          <span className="block text-muted-foreground">Not in the catalogue</span>
                        </>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap tabular-nums">
                      {formatQuantity(item.quantity, item.unit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          <Section title="Message">
            {quote.message ? (
              <p className="leading-relaxed whitespace-pre-wrap">{quote.message}</p>
            ) : (
              <p className="text-muted-foreground">No message.</p>
            )}
          </Section>
        </div>

        <aside className="flex flex-col gap-6 xl:sticky xl:top-10">
          <Section title="Update">
            <QuoteStatusForm action={updateQuoteStatus.bind(null, quote.id)} current={quote.status} />
          </Section>
          <Section title="Activity">
            <ol className="flex flex-col gap-4 text-sm">
              {quote.activity.map((a) => (
                <ActivityEntry key={a.id} entry={a} />
              ))}
              <li>
                <p>Request received from the website</p>
                <p className="text-muted-foreground tabular-nums">{formatDateTime(quote.createdAt)}</p>
              </li>
            </ol>
          </Section>
        </aside>
      </div>
    </div>
  );
}

function ActivityEntry({ entry }: { entry: QuoteActivity }) {
  return (
    <li>
      <p>
        <span className="font-medium">{entry.actor}</span>{" "}
        {entry.from && entry.to ? (
          <>
            moved it from {LEAD_STATUS_LABELS[entry.from]} to <span className="font-medium">{LEAD_STATUS_LABELS[entry.to]}</span>
          </>
        ) : (
          "added a note"
        )}
      </p>
      {entry.note && (
        <p className="mt-1 rounded-md bg-muted px-3 py-2 leading-relaxed whitespace-pre-wrap">{entry.note}</p>
      )}
      <p className="mt-1 text-muted-foreground tabular-nums">{formatDateTime(entry.at)}</p>
    </li>
  );
}

function Section({ title, flush, children }: { title: string; flush?: boolean; children: ReactNode }) {
  return (
    <section className={cn("rounded-lg border border-border bg-card", flush ? "pt-5" : "p-5")}>
      <h2 className={cn("font-semibold", flush ? "mb-4 px-5" : "mb-4")}>{title}</h2>
      {children}
    </section>
  );
}

function Detail({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  );
}

function Missing() {
  return <span className="text-muted-foreground">Not given</span>;
}
