import Link from "next/link";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { site } from "@/config/site";
import { PageIntro } from "@/components/content/PageIntro";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/about", title: dict.about.title });
}

export default async function AboutPage() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.about;

  // FR-08: firm details as on the registration certificate. PAN only once publishing it is approved.
  const rows: { label: string; value: string }[] = [
    { label: t.firmName, value: site.name[locale] },
    { label: t.firmType, value: t.firmTypeValue },
    { label: t.proprietorLabel, value: t.proprietor },
    { label: t.address, value: dict.footer.address },
    { label: t.registeredWith, value: t.registeredWithValue },
    { label: t.registrationNo, value: site.firmRegistration },
    { label: t.registeredOn, value: t.registeredOnValue },
    { label: t.purpose, value: t.purposeValue },
    ...(site.showPan ? [{ label: t.pan, value: `${site.pan} · ${t.panWith}` }] : []),
  ];

  return (
    <div className="shell py-6 md:py-12">
      <PageIntro title={t.title} intro={t.intro.replace("{name}", site.name[locale])} />

      <section aria-labelledby="about-registration" className="mt-12 max-w-3xl">
        <h2 id="about-registration" className="text-xl font-semibold">
          {t.registrationTitle}
        </h2>
        <p className="mt-2 text-muted-foreground">{t.registrationText}</p>
        <dl className="mt-6 divide-y divide-border rounded-2xl border border-border bg-card">
          {rows.map((r) => (
            <div key={r.label} className="grid gap-1 px-5 py-4 sm:grid-cols-[200px_1fr] sm:gap-6">
              <dt className="text-sm text-muted-foreground">{r.label}</dt>
              <dd className="font-medium">{r.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href={`/${locale}/products`}
          className="btn btn-primary"
        >
          {t.productsCta}
        </Link>
        <Link
          href={`/${locale}/contact`}
          className="btn btn-outline"
        >
          {t.contactCta}
        </Link>
      </div>
    </div>
  );
}
