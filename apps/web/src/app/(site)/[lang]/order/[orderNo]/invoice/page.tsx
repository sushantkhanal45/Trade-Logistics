import Link from "next/link";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { getBuyerInvoice } from "@/lib/invoice";
import { getContactNumbers } from "@/lib/contact";
import { mainCall } from "@/lib/contact-numbers";
import { InvoiceDocument } from "@/components/invoice/InvoiceDocument";
import { PrintButton } from "@/components/invoice/PrintButton";
import { privatePage } from "@/lib/seo";

type Props = {
  params: Promise<{ orderNo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata() {
  const dict = await getDictionary();
  // Same private link as the order page: keep it out of search engines and Referer headers.
  return { title: dict.order.viewInvoice, ...privatePage, referrer: "no-referrer" as const };
}

/** FR-18: the buyer's invoice, opened from their order page. */
export default async function BuyerInvoicePage({ params, searchParams }: Props) {
  const dict = await getDictionary();
  return (
    <div className="bg-muted px-4 py-8 md:px-6 md:py-12 print:bg-transparent print:p-0">
      <Suspense fallback={<p className="mx-auto max-w-[800px] text-muted-foreground">{dict.checkout.loading}</p>}>
        <InvoiceView params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function InvoiceView({ params, searchParams }: Props) {
  await io();
  const [{ orderNo }, sp, locale, dict] = await Promise.all([params, searchParams, getLocale(), getDictionary()]);
  const token = typeof sp.t === "string" ? sp.t : null;
  const invoice = token ? await getBuyerInvoice(orderNo, token) : null;
  if (!invoice || !token) notFound();

  return (
    <>
      <div className="mx-auto mb-4 flex max-w-[800px] flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/${locale}/order/${orderNo}?t=${encodeURIComponent(token)}`}
          className="inline-flex h-11 items-center gap-2 font-medium text-primary underline-offset-4 hover:underline"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {dict.order.backToOrder}
        </Link>
        <PrintButton
          label={dict.order.printInvoice}
          className="inline-flex h-11 items-center gap-2 rounded-md border border-border bg-card px-4 font-semibold transition-colors hover:bg-muted"
        />
      </div>
      <InvoiceDocument invoice={invoice} phone={mainCall(await getContactNumbers())} />
    </>
  );
}
