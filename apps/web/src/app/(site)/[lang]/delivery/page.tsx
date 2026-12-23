import Link from "next/link";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { PageIntro, TextSections } from "@/components/content/PageIntro";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/delivery", title: dict.delivery.title, description: dict.delivery.intro });
}

/** FR-05: areas, charges and timings are client-supplied and still TBD, so nothing specific is stated. */
export default async function DeliveryPage() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.delivery;

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <PageIntro title={t.title} intro={t.intro} />
      <div className="mt-12">
        <TextSections sections={t.sections} />
      </div>
      <p className="mt-10 max-w-prose rounded-md bg-muted px-4 py-3 text-sm">{t.note}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href={`/${locale}/contact`}
          className="inline-flex h-11 items-center rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover"
        >
          {t.contactCta}
        </Link>
        <Link
          href={`/${locale}/contact?topic=buying`}
          className="inline-flex h-11 items-center rounded-md border border-border px-5 font-semibold hover:bg-muted"
        >
          {t.quoteCta}
        </Link>
      </div>
    </div>
  );
}
