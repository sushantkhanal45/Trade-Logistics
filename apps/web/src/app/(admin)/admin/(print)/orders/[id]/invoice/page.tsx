import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { getInvoiceForOrder } from "@/lib/invoice";
import { getContactNumbers } from "@/lib/contact";
import { mainCall } from "@/lib/contact-numbers";
import { BackLink } from "@/components/admin/BackLink";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { InvoiceDocument } from "@/components/invoice/InvoiceDocument";
import { PrintButton } from "@/components/invoice/PrintButton";
import { buttonClass } from "@/components/admin/form";

export const metadata = { title: "Invoice | Admin" };

type Props = { params: Promise<{ id: string }> };

/** FR-18: the invoice for printing. Outside the admin panel layout, so no sidebar prints. */
export default function AdminInvoicePage({ params }: Props) {
  return (
    <div className="px-4 py-8 md:px-6 print:p-0">
      <Suspense fallback={<ContentSkeleton className="mx-auto max-w-[820px]" />}>
        <AdminInvoice params={params} />
      </Suspense>
    </div>
  );
}

async function AdminInvoice({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const invoice = await getInvoiceForOrder(id);
  if (!invoice) notFound();

  return (
    <>
      <div className="mx-auto mb-4 flex max-w-[820px] flex-wrap items-center justify-between gap-3 print:hidden">
        <BackLink href={`/admin/orders/${id}`}>Order {invoice.orderNo}</BackLink>
        <PrintButton label="Print or save as PDF" className={buttonClass.outline} />
      </div>
      <InvoiceDocument invoice={invoice} phoneNumber={mainCall(await getContactNumbers())} />
    </>
  );
}
