import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { updateLeadStatus } from "@/actions/admin/leads";
import { getQuote } from "@/lib/admin/quotes";
import { formatDateTime, formatQuantity } from "@/lib/admin/format";
import { BackLink } from "@/components/admin/BackLink";
import { LeadStatusBadge } from "@/components/admin/LeadStatusBadge";
import { LeadStatusForm } from "@/components/admin/LeadStatusForm";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { ActivityList, ContactActions, Detail, Missing, Section } from "@/components/admin/leads";

export const metadata = { title: "Quote request | Admin" };

export default function QuotePage({ params }: PageProps<"/admin/quotes/[id]">) {
  return (
    <div className="max-w-[1100px]">
      <BackLink href="/admin/quotes">Quote requests</BackLink>
      <Suspense fallback={<ContentSkeleton className="mt-2" />}>
        <QuoteDetailView params={params} />
      </Suspense>
    </div>
  );
}

async function QuoteDetailView({ params }: Pick<PageProps<"/admin/quotes/[id]">, "params">) {
  const { id } = await params;
  const quote = await getQuote(id);
  if (!quote) notFound();

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">{quote.name}</h1>
        <LeadStatusBadge status={quote.status} />
      </div>
      <p className="mt-1 text-muted-foreground">
        <span className="font-mono text-sm">{quote.refNo}</span> · received {formatDateTime(quote.createdAt)}
      </p>

      <div className="mt-8 grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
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
            <ContactActions mobile={quote.mobile} email={quote.email} name={quote.name} refNo={quote.refNo} />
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
                    <td className="px-5 py-3 text-right whitespace-nowrap tabular-nums">{formatQuantity(item.quantity, item.unit)}</td>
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
            <LeadStatusForm action={updateLeadStatus.bind(null, "QuoteRequest", quote.id)} current={quote.status} />
          </Section>
          <Section title="Activity">
            <ActivityList activity={quote.activity} receivedAt={quote.createdAt} />
          </Section>
        </aside>
      </div>
    </>
  );
}
