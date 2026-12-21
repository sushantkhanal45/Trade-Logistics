import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Cable,
  Cog,
  Flame,
  HardHat,
  MessageCircle,
  NotebookPen,
  QrCode,
  Shirt,
  ShoppingBasket,
  ShoppingCart,
  Sprout,
  type LucideIcon,
} from "lucide-react";
import { categorySlugs, type CategorySlug } from "@/config/site";
import { getDictionary, getLocale } from "@/i18n/dictionaries";

const categoryIcons: Record<CategorySlug, LucideIcon> = {
  grocery: ShoppingBasket,
  "fruits-vegetables": Sprout,
  construction: HardHat,
  electrical: Cable,
  textiles: Shirt,
  stationery: NotebookPen,
  machinery: Cog,
  "fuel-coal": Flame,
};

const stepIcons: LucideIcon[] = [ShoppingCart, QrCode, MessageCircle];

export default async function HomePage() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.home;

  return (
    <>
      {/* Hero */}
      <section className="border-b border-border bg-card">
        <div className="animate-rise mx-auto max-w-[1200px] px-4 py-16 md:px-6 md:py-24">
          <p className="text-sm font-medium uppercase tracking-wider text-primary">{t.eyebrow}</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight tracking-tight md:text-5xl">
            {t.heroTitle}
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">{t.heroText}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href={`/${locale}/products`}
              className="inline-flex h-12 items-center gap-2 rounded-md bg-primary px-6 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover"
            >
              {t.browse}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>
            <Link
              href={`/${locale}/quote`}
              className="inline-flex h-12 items-center rounded-md border border-border bg-card px-6 font-semibold transition-colors duration-200 hover:bg-muted"
            >
              {t.requestQuote}
            </Link>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-[1200px] px-4 py-16 md:px-6 md:py-24">
        <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">{t.categoriesTitle}</h2>
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 md:gap-4">
          {categorySlugs.map((slug) => {
            const Icon = categoryIcons[slug];
            return (
              <li key={slug}>
                <Link
                  href={`/${locale}/products/${slug}`}
                  className="group flex h-full flex-col gap-4 rounded-lg border border-border bg-card p-5 transition-colors duration-200 hover:border-primary"
                >
                  <span className="grid size-11 place-items-center rounded-md bg-muted text-primary">
                    <Icon aria-hidden className="size-5" strokeWidth={1.5} />
                  </span>
                  <span className="font-medium leading-snug">{dict.categories[slug]}</span>
                  <ArrowRight
                    aria-hidden
                    className="mt-auto size-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary"
                    strokeWidth={1.5}
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* How ordering works */}
      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-[1200px] px-4 py-16 md:px-6 md:py-24">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">{t.howTitle}</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {t.steps.map((step, i) => {
              const Icon = stepIcons[i];
              return (
                <li key={step.title} className="flex gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full border border-border text-primary">
                    <Icon aria-hidden className="size-5" strokeWidth={1.5} />
                  </span>
                  <div>
                    <p className="font-semibold">
                      <span className="text-muted-foreground">{i + 1}. </span>
                      {step.title}
                    </p>
                    <p className="mt-1 text-muted-foreground">{step.text}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Trust + bulk quote */}
      <section className="mx-auto grid max-w-[1200px] gap-4 px-4 py-16 md:grid-cols-2 md:px-6 md:py-24">
        <div className="rounded-lg border border-border bg-card p-6 md:p-8">
          <BadgeCheck aria-hidden className="size-6 text-primary" strokeWidth={1.5} />
          <h2 className="mt-4 text-xl font-semibold">{t.trustTitle}</h2>
          <p className="mt-2 text-muted-foreground">{t.trustText}</p>
        </div>
        <div className="flex flex-col rounded-lg bg-primary p-6 text-on-primary md:p-8">
          <h2 className="text-xl font-semibold">{t.quoteTitle}</h2>
          <p className="mt-2 text-white/85">{t.quoteText}</p>
          <Link
            href={`/${locale}/quote`}
            className="mt-6 inline-flex h-12 w-fit items-center gap-2 rounded-md bg-card px-6 font-semibold text-primary transition-colors duration-200 hover:bg-muted"
          >
            {t.requestQuote}
            <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
          </Link>
        </div>
      </section>
    </>
  );
}
