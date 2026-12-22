import Link from "next/link";
import { Suspense } from "react";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { getQuoteProductOptions } from "@/lib/quote";
import { whatsappLink } from "@/lib/whatsapp";
import { getContactNumbers } from "@/lib/contact";
import { mainWhatsApp } from "@/lib/contact-numbers";
import { QuoteForm } from "@/components/quote/QuoteForm";
import { PageIntro, Steps } from "@/components/content/PageIntro";
import { MessageCircle } from "lucide-react";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/quote", title: dict.quote.title, description: dict.quote.intro });
}

export default async function QuotePage({ searchParams }: PageProps<"/[lang]/quote">) {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.quote;
  const whatsappNumber = mainWhatsApp(await getContactNumbers());
  const whatsapp = whatsappLink(whatsappNumber, dict.whatsapp.greeting);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <PageIntro title={t.title} intro={t.intro} />

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_360px] lg:gap-10">
        <Suspense fallback={<FormSkeleton />}>
          <QuoteFormWithParams searchParams={searchParams} locale={locale} labels={t} whatsappNumber={whatsappNumber} />
        </Suspense>

        <aside className="h-fit overflow-hidden rounded-xl bg-primary-hover text-on-primary lg:sticky lg:top-24">
          <div className="p-6 md:p-7">
            <h2 className="text-xl">{t.nextTitle}</h2>
            <div className="mt-6">
              <Steps steps={t.next} tone="dark" />
            </div>
          </div>
          <div className="border-t border-white/15 p-6 md:px-7">
            {whatsapp ? (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 font-semibold hover:underline"
              >
                <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
                {dict.whatsapp.label}
              </a>
            ) : (
              <Link href={`/${locale}/contact`} className="inline-flex min-h-11 items-center gap-2 font-semibold hover:underline">
                <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
                {dict.nav.contact}
              </Link>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

async function QuoteFormWithParams({
  searchParams,
  locale,
  labels,
  whatsappNumber,
}: {
  searchParams: PageProps<"/[lang]/quote">["searchParams"];
  locale: Locale;
  labels: Dictionary["quote"];
  whatsappNumber: string | null;
}) {
  const [params, options] = await Promise.all([searchParams, getQuoteProductOptions(locale)]);
  const product = typeof params.product === "string" ? params.product : undefined;

  return (
    <QuoteForm
      options={options}
      preselectedSlug={product}
      fromCart={params.from === "cart"}
      labels={labels}
      whatsappNumber={whatsappNumber}
    />
  );
}

function FormSkeleton() {
  return (
    <div aria-hidden className="animate-pulse space-y-5">
      <div className="h-4 w-56 rounded bg-muted" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-4 rounded-xl border border-border bg-card p-5 md:p-7">
          <div className="h-8 w-48 rounded bg-muted" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="h-12 rounded-md bg-muted" />
            <div className="h-12 rounded-md bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
