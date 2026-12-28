import { Suspense } from "react";
import { notFound } from "next/navigation";
import { deleteInquiry, updateLeadStatus } from "@/actions/admin/leads";
import { getInquiry } from "@/lib/admin/inquiries";
import { formatDateTime } from "@/lib/admin/format";
import { deletionDay } from "@/lib/admin/enquiry-expiry";
import { BackLink } from "@/components/admin/BackLink";
import { DeleteSection } from "@/components/admin/DeleteSection";
import { InquiryTypeLabel } from "@/components/admin/InquiryTypeLabel";
import { LeadStatusBadge } from "@/components/admin/LeadStatusBadge";
import { LeadStatusForm } from "@/components/admin/LeadStatusForm";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { ActivityList, ContactActions, Detail, Missing, Section } from "@/components/admin/leads";

export const metadata = { title: "Enquiry | Admin" };

export default function EnquiryPage({ params }: PageProps<"/admin/enquiries/[id]">) {
  return (
    <div className="max-w-[1100px]">
      <BackLink href="/admin/enquiries">Enquiries</BackLink>
      <Suspense fallback={<ContentSkeleton className="mt-2" />}>
        <EnquiryDetailView params={params} />
      </Suspense>
    </div>
  );
}

async function EnquiryDetailView({ params }: Pick<PageProps<"/admin/enquiries/[id]">, "params">) {
  const { id } = await params;
  const inquiry = await getInquiry(id);
  if (!inquiry) notFound();
  const trade = inquiry.details;

  return (
    <>
      <div className="mt-2">
        <InquiryTypeLabel type={inquiry.type} />
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">{inquiry.name}</h1>
        <LeadStatusBadge status={inquiry.status} />
      </div>
      <p className="mt-1 text-muted-foreground">
        <span className="font-mono text-sm">{inquiry.refNo}</span> · received {formatDateTime(inquiry.createdAt)} · deleted automatically on {deletionDay(inquiry.createdAt)}
      </p>

      <div className="mt-8 grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
        <div className="flex flex-col gap-6">
          <Section title="From">
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Detail label="Name">{inquiry.name}</Detail>
              {/* Only the trade form asks for a business. */}
              {trade && <Detail label="Business">{inquiry.businessName ?? <Missing />}</Detail>}
              <Detail label="Phone">
                <span className="tabular-nums">{inquiry.mobile}</span>
              </Detail>
              <Detail label="Email">{inquiry.email ?? <Missing />}</Detail>
            </dl>
            <ContactActions mobile={inquiry.mobile} email={inquiry.email} name={inquiry.name} refNo={inquiry.refNo} subject="enquiry" />
          </Section>

          {trade && (
            <Section title="Shipment">
              <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                <Detail label="Goods" className="sm:col-span-2">
                  {trade.goods ?? <Missing />}
                </Detail>
                <Detail label="Quantity">{trade.quantity ?? <Missing />}</Detail>
                <div className="hidden sm:block" />
                <Detail label="From">{trade.origin ?? <Missing />}</Detail>
                <Detail label="To">{trade.destination ?? <Missing />}</Detail>
              </dl>
            </Section>
          )}

          <Section title="Message">
            <p className="leading-relaxed whitespace-pre-wrap">{inquiry.message}</p>
          </Section>
        </div>

        <aside className="flex flex-col gap-6 xl:sticky xl:top-10">
          <Section title="Update">
            <LeadStatusForm action={updateLeadStatus.bind(null, "Inquiry", inquiry.id)} current={inquiry.status} />
          </Section>
          <Section title="Activity">
            <ActivityList activity={inquiry.activity} receivedAt={inquiry.createdAt} />
          </Section>
          <DeleteSection
            title="Delete enquiry"
            description={
              <>
                For spam, or when the sender asks. It can&apos;t be undone. If it is in the Google Sheet, delete its row
                there too. Otherwise it is deleted by itself on{" "}
                {deletionDay(inquiry.createdAt)}.
              </>
            }
            button="Delete enquiry"
            question={`Delete the enquiry from ${inquiry.name}?`}
            warning="It is removed for good. If it is in the Google Sheet, delete its row there too."
            action={deleteInquiry.bind(null, inquiry.id)}
          />
        </aside>
      </div>
    </>
  );
}
