import Link from "next/link";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Warehouse, type LucideIcon } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { Steps } from "@/components/content/PageIntro";
import { PageHero, photoCaption } from "@/components/content/PageHero";
import { BORDER_PHOTO } from "@/components/home/heroSlides";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/import-export", title: dict.importExport.title, description: dict.importExport.intro });
}

const serviceIcons: LucideIcon[] = [ArrowDownLeft, ArrowUpRight, Warehouse];

export default async function ImportExportPage() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.importExport;

  return (
    <>
      <PageHero
        photo={BORDER_PHOTO}
        caption={photoCaption(BORDER_PHOTO, dict.home.slides, dict.home.slideCredit)}
        breadcrumbs={[{ label: dict.products.home, href: `/${locale}` }, { label: t.title }]}
        eyebrow={dict.home.heroTag}
        title={t.title}
        intro={t.intro}
      >
        <Link href={`/${locale}/contact?topic=trade`} className="btn btn-light btn-lg">
          {t.ctaButton}
          <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
        </Link>
      </PageHero>

      <div className="shell py-10 md:py-14">
      <section aria-labelledby="ie-services">
        <h2 id="ie-services" className="text-2xl md:text-3xl">
          {t.servicesTitle}
        </h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3 md:gap-5">
          {t.services.map((s, i) => {
            const Icon = serviceIcons[i % serviceIcons.length];
            return (
              <li key={s.title} className="rounded-2xl border border-border bg-card p-6">
                <span className="grid size-11 place-items-center rounded-full bg-primary-soft text-primary">
                  <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                </span>
                <p className="mt-5 text-lg font-semibold">{s.title}</p>
                <p className="mt-2 text-muted-foreground">{s.text}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-12 grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="ie-goods" className="rounded-2xl border border-border bg-card p-6 md:p-7">
          <h2 id="ie-goods" className="text-xl">
            {t.goodsTitle}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">{t.goodsIntro}</p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {t.goods.map((g) => (
              <li key={g} className="rounded-full border border-border bg-background px-3.5 py-1.5 text-sm">
                {g}
              </li>
            ))}
          </ul>
          <p className="mt-5 border-t border-border pt-4 text-sm text-muted-foreground">{t.goodsNote}</p>
        </section>

        <section aria-labelledby="ie-process" className="rounded-2xl bg-primary-hover p-6 text-on-primary md:p-7">
          <h2 id="ie-process" className="mb-6 text-xl">
            {t.processTitle}
          </h2>
          <Steps steps={t.process} tone="dark" />
        </section>
      </div>

      {/* The inquiry form now lives on the contact page ("Import / export" topic); #inquiry still lands here. */}
      <section
        id="inquiry"
        aria-labelledby="ie-form"
        className="mt-14 flex scroll-mt-24 flex-col gap-6 rounded-xl border border-border bg-sand p-6 md:flex-row md:items-center md:justify-between md:p-8"
      >
        <div className="max-w-2xl">
          <span aria-hidden className="block h-px w-10 bg-brass" />
          <h2 id="ie-form" className="mt-4 text-2xl md:text-3xl">
            {t.formTitle}
          </h2>
          <p className="mt-3 text-muted-foreground">{t.ctaText}</p>
        </div>
        <Link
          href={`/${locale}/contact?topic=trade`}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-6 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover"
        >
          {t.ctaButton}
          <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
        </Link>
      </section>
    </div>
    </>
  );
}
