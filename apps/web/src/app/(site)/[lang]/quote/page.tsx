import Link from "next/link";
import { Suspense } from "react";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { getQuoteProductOptions } from "@/lib/quote";
import { whatsappLink } from "@/lib/whatsapp";
import { getContactNumbers } from "@/lib/contact";
import { mainWhatsApp } from "@/lib/contact-numbers";
import { QuoteForm } from "@/components/quote/QuoteForm";
import { Steps } from "@/components/content/PageIntro";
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
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{t.title}</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">{t.intro}</p>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_340px]">
        <Suspense fallback={<FormSkeleton />}>
          <QuoteFormWithParams searchParams={searchParams} locale={locale} labels={t} whatsappNumber={whatsappNumber} />
        </Suspense>

        <aside className="h-fit rounded-lg border border-border bg-card p-6 lg:sticky lg:top-24">
          <h2 className="font-semibold">{t.nextTitle}</h2>
          <div className="mt-5">
            <Steps steps={t.next} />
          </div>
          <p className="mt-6 border-t border-border pt-5 text-sm text-muted-foreground">
            {whatsapp ? (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
                {dict.whatsapp.label}
              </a>
            ) : (
              <Link href={`/${locale}/contact`} className="font-medium text-primary hover:underline">
                {dict.nav.contact}
              </Link>
            )}
          </p>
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
    <div aria-hidden className="space-y-4">
      <div className="h-6 w-40 rounded bg-muted" />
      <div className="h-28 rounded-lg bg-muted" />
      <div className="h-6 w-32 rounded bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-11 rounded-md bg-muted" />
        <div className="h-11 rounded-md bg-muted" />
      </div>
    </div>
  );
}
