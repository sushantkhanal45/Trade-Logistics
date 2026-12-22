import { getDictionary } from "@/i18n/dictionaries";
import { PageIntro, Steps } from "@/components/content/PageIntro";
import { TradeInquiryForm } from "@/components/trade/TradeInquiryForm";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/import-export", title: dict.importExport.title, description: dict.importExport.intro });
}

export default async function ImportExportPage() {
  const dict = await getDictionary();
  const t = dict.importExport;

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <PageIntro title={t.title} intro={t.intro} />

      <section aria-labelledby="ie-services" className="mt-12">
        <h2 id="ie-services" className="text-xl font-semibold">
          {t.servicesTitle}
        </h2>
        <ul className="mt-5 grid gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-3">
          {t.services.map((s) => (
            <li key={s.title} className="bg-card p-6">
              <p className="font-semibold">{s.title}</p>
              <p className="mt-2 text-sm text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-12 grid gap-12 lg:grid-cols-2">
        <section aria-labelledby="ie-goods">
          <h2 id="ie-goods" className="text-xl font-semibold">
            {t.goodsTitle}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">{t.goodsIntro}</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {t.goods.map((g) => (
              <li key={g} className="rounded-md border border-border bg-card px-3 py-1.5 text-sm">
                {g}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">{t.goodsNote}</p>
        </section>

        <section aria-labelledby="ie-process">
          <h2 id="ie-process" className="mb-5 text-xl font-semibold">
            {t.processTitle}
          </h2>
          <Steps steps={t.process} />
        </section>
      </div>

      <section
        id="inquiry"
        aria-labelledby="ie-form"
        className="mt-14 scroll-mt-24 rounded-lg border border-border bg-card p-6 md:p-8"
      >
        <h2 id="ie-form" className="mb-6 text-xl font-semibold">
          {t.formTitle}
        </h2>
        <TradeInquiryForm labels={t} />
      </section>
    </div>
  );
}
