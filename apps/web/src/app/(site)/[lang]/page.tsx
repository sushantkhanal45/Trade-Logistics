import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  FileText,
  MapPin,
  MessageCircle,
  ShoppingCart,
  Sparkles,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { getCategories, getCategoryProducts, type ProductSummary } from "@/lib/catalog";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { ProductCard } from "@/components/product/ProductCard";
import { HERO_SLIDES } from "@/components/home/heroSlides";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { pageMetadata } from "@/lib/seo";
import { formatNumber } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import { getContactNumbers, getSocialLinks } from "@/lib/contact";
import { mainCall, mainWhatsApp } from "@/lib/contact-numbers";
import { siteUrl } from "@/lib/site-url";
import { businessJsonLd } from "@/lib/structured-data";
import { JsonLd } from "@/components/seo/JsonLd";
import { cn } from "@/lib/utils";

const tradeIcons: LucideIcon[] = [ArrowDownLeft, ArrowUpRight, Warehouse];

/** Soft backgrounds for the round category icons, cycled in category order. */
const iconTints = ["bg-primary-soft", "bg-sand", "bg-mist", "bg-muted"];

const container = "shell";

export async function generateMetadata() {
  return pageMetadata({ path: "" });
}

export default async function HomePage() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.home;
  // Managed in the admin; cached with the catalogue and refreshed when it changes.
  const categories = await getCategories(locale);
  // First page of each category (same cache as the category pages), for photos, names and featured products.
  const pages = await Promise.all(
    categories.map((c) => (c.productCount > 0 ? getCategoryProducts(c.slug, locale) : Promise.resolve(null))),
  );

  const covers = new Map<string, string>();
  const featured: ProductSummary[] = [];
  categories.forEach((c, i) => {
    const products = pages[i]?.products ?? [];
    const withPhoto = products.findLast((p) => p.imageUrl);
    if (withPhoto?.imageUrl) covers.set(c.slug, withPhoto.imageUrl);
    // One ready-to-order product per category, preferring one with a photo.
    const ready = products.find((p) => p.cartAllowed && p.imageUrl) ?? products.find((p) => p.cartAllowed);
    if (ready && featured.length < 8) featured.push(ready);
  });
  // Full rows only: 4 or 8.
  const featuredShown = featured.slice(0, featured.length >= 8 ? 8 : 4);

  const [numbers, social] = await Promise.all([getContactNumbers(), getSocialLinks()]);
  const mainNumber = mainWhatsApp(numbers);
  const whatsapp = whatsappLink(mainNumber, dict.whatsapp.greeting);
  const count = (n: number) => (n === 1 ? t.productOne : t.productMany).replace("{n}", formatNumber(n, locale));
  const hero = HERO_SLIDES[0];
  const border = HERO_SLIDES[1];

  return (
    <div className="page-stack">
      {/* For search engines: the business, its address, phone and social pages. */}
      <JsonLd data={businessJsonLd({ locale, origin: siteUrl, phone: mainCall(numbers), social })} />
      {/* ── Hero: banner, with two side cards from tablet width ─ */}
      <section className={cn(container, "grid gap-3 md:gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_22rem]")}>
        <div className="relative isolate flex flex-col justify-between overflow-hidden rounded-2xl bg-primary-hover p-5 text-white sm:p-8 lg:min-h-[27rem] xl:min-h-[30rem] xl:p-12">
          <Image src={hero.src} alt="" fill preload sizes="(min-width: 1024px) 66vw, 100vw" className="-z-20 object-cover" />
          {/* Darker on phones, where the text covers the whole photo. */}
          <span
            aria-hidden
            className="absolute inset-0 -z-10 bg-primary-hover/85 sm:bg-transparent sm:bg-linear-to-r sm:from-primary-hover/95 sm:via-primary-hover/80 sm:to-primary-hover/25"
          />
          <div className="max-w-2xl">
            <p className="inline-flex max-w-full items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-medium ring-1 ring-white/20 backdrop-blur-sm sm:text-sm">
              <MapPin aria-hidden className="size-4 shrink-0 text-olive-light" strokeWidth={2} />
              <span className="truncate">{t.eyebrow}</span>
              <span aria-hidden className="hidden text-white/40 md:inline">
                ·
              </span>
              <span className="hidden md:inline">{t.heroTag}</span>
            </p>
            <h1 className="heading-hero mt-4 sm:mt-6">{t.heroTitle}</h1>
            <p className="mt-3 max-w-xl text-[15px] text-white/85 sm:mt-4 sm:text-lg">{t.heroText}</p>
            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:mt-8 sm:flex sm:flex-wrap sm:gap-3">
              <Link href={`/${locale}/products`} className="btn btn-light h-12 px-4 sm:px-6">
                {t.browse}
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
              <Link href={`/${locale}/contact?topic=buying`} className="btn btn-glass h-12 px-4 sm:px-6">
                {t.requestQuote}
              </Link>
            </div>
          </div>
          <div className="mt-6 flex flex-col gap-3 sm:mt-10 md:flex-row md:items-end md:justify-between">
            <ul className="hidden flex-wrap gap-2 sm:flex">
              {t.heroPoints.map((point) => (
                <li
                  key={point}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm ring-1 ring-white/15 backdrop-blur-sm"
                >
                  <BadgeCheck aria-hidden className="size-4 text-olive-light" strokeWidth={2} />
                  {point}
                </li>
              ))}
            </ul>
            <p className="shrink-0 text-xs text-white/60">
              {t.slideCredit}: {hero.credit}
            </p>
          </div>
        </div>

        {/* Side cards: a row under the banner on tablets, a column beside it on laptops.
            Phones skip them: the banner already offers a quote, and the floating button opens WhatsApp. */}
        <div className="hidden gap-3 sm:grid sm:grid-cols-2 md:gap-4 lg:grid-cols-1 lg:grid-rows-2">
          <Link href={`/${locale}/contact?topic=buying`} className="lift group flex flex-col justify-between rounded-2xl bg-sand p-5 xl:p-6">
            <span>
              <span className="grid size-11 place-items-center rounded-full bg-card text-brass-deep">
                <FileText aria-hidden className="size-5" strokeWidth={1.75} />
              </span>
              <span className="mt-4 block text-lg font-bold tracking-tight xl:text-xl">{t.quoteTitle}</span>
              <span className="mt-1.5 block text-sm text-muted-foreground">{t.quoteText}</span>
            </span>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:underline">
              {t.requestQuote}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </span>
          </Link>

          <div className="flex flex-col justify-between rounded-2xl bg-primary-soft p-5 xl:p-6">
            <span>
              <span className="grid size-11 place-items-center rounded-full bg-card text-primary">
                <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
              </span>
              <span className="mt-4 block text-lg font-bold tracking-tight xl:text-xl">{t.contactTitle}</span>
              <span className="mt-1.5 block text-sm text-muted-foreground">{t.contactText}</span>
            </span>
            {/* WhatsApp once the number is set in the admin; the contact page until then. */}
            {whatsapp ? (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm mt-4 self-start">
                <MessageCircle aria-hidden className="size-4" strokeWidth={2} />
                {t.whatsapp}
              </a>
            ) : (
              <Link href={`/${locale}/contact`} className="btn btn-primary btn-sm mt-4 self-start">
                {t.contactUs}
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ── Round category icons ───────────────────────────── */}
      {categories.length > 0 && (
        <section aria-label={t.categoriesTitle} className={container}>
          <ul className="scroll-row -mx-4 px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:auto-cols-fr lg:grid-flow-col lg:gap-4 lg:px-0">
            {categories.map((c, i) => (
              <li key={c.slug} className="w-[5.5rem] shrink-0 sm:w-24 lg:w-auto">
                <Link href={`/${locale}/products/${c.slug}`} className="group flex flex-col items-center gap-2.5 text-center">
                  <span
                    className={cn(
                      "grid size-[4.5rem] place-items-center rounded-full text-primary ring-1 ring-border transition-[box-shadow,transform] duration-200 group-hover:-translate-y-0.5 group-hover:shadow-(--shadow-lift) sm:size-20 xl:size-24",
                      iconTints[i % iconTints.length],
                    )}
                  >
                    <CategoryIcon name={c.icon} aria-hidden className="size-7 sm:size-8 xl:size-9" strokeWidth={1.5} />
                  </span>
                  <span className="text-sm leading-snug font-medium group-hover:text-primary">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── Ready to order ─────────────────────────────────── */}
      {featuredShown.length >= 4 && (
        <section className={container}>
          <div className="surface p-4 sm:p-6 xl:p-8">
            <SectionHeading
              icon={Sparkles}
              eyebrow={t.ways[0].title}
              title={t.featuredTitle}
              text={t.featuredText}
              action={{ href: `/${locale}/products`, label: t.viewAll }}
            />
            <ul className="mt-5 grid grid-cols-2 gap-3 md:mt-6 md:gap-4 lg:grid-cols-4">
              {featuredShown.map((p) => (
                <li key={p.id}>
                  <ProductCard product={p} locale={locale} dict={dict} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── Categories under one roof ──────────────────────── */}
      <section className={container}>
        <SectionHeading
          icon={Warehouse}
          eyebrow={t.heroTag}
          title={t.categoriesTitle}
          text={t.categoriesText}
          action={categories.length > 0 ? { href: `/${locale}/products`, label: t.viewAll } : undefined}
        />
        {categories.length > 0 ? (
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 md:mt-6 md:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {categories.map((c, i) => {
              const cover = covers.get(c.slug);
              const names = (pages[i]?.products ?? []).slice(0, 3).map((p) => p.name);
              return (
                <li key={c.slug}>
                  <Link
                    href={`/${locale}/products/${c.slug}`}
                    className="surface lift group flex h-full items-stretch gap-4 p-4 sm:p-5"
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-lg leading-snug font-bold tracking-tight group-hover:text-primary">{c.name}</span>
                      <span className="text-sm text-muted-foreground">{count(c.productCount)}</span>
                      {names.length > 0 && (
                        <span className="mt-4 space-y-1 text-sm text-muted-foreground">
                          {names.map((n) => (
                            <span key={n} className="block truncate">
                              {n}
                            </span>
                          ))}
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        "relative grid size-24 shrink-0 place-items-center self-center overflow-hidden rounded-xl text-primary",
                        iconTints[i % iconTints.length],
                      )}
                    >
                      {cover ? (
                        <Image
                          src={cover}
                          alt=""
                          fill
                          sizes="96px"
                          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                        />
                      ) : (
                        <CategoryIcon name={c.icon} aria-hidden className="size-10" strokeWidth={1.5} />
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          // Shown until the admin adds categories.
          <div className="surface mt-6 flex flex-col items-start gap-5 border-dashed p-6 sm:flex-row sm:items-center sm:justify-between md:p-8">
            <p className="max-w-xl text-muted-foreground">{t.categoriesEmpty}</p>
            <Link href={`/${locale}/contact?topic=buying`} className="btn btn-primary btn-lg shrink-0">
              {t.requestQuote}
            </Link>
          </div>
        )}
      </section>

      {/* ── How ordering online works ──────────────────────── */}
      <section className={container}>
        <div className="rounded-2xl bg-mist px-5 py-8 text-center md:px-10 md:py-14">
          <p className="eyebrow">
            <ShoppingCart aria-hidden className="size-4" strokeWidth={2} />
            {t.ways[0].title}
          </p>
          <h2 className="heading-section mt-2">{t.howTitle}</h2>
          <ol className="mx-auto mt-8 grid max-w-4xl gap-6 sm:grid-cols-3 md:mt-10 md:gap-8">
            {t.steps.map((step, i) => (
              <li key={step.title} className="flex flex-col items-center">
                <span className="relative grid size-16 place-items-center rounded-full bg-card text-primary shadow-(--shadow-lift)">
                  <span className="text-xl font-bold">{formatNumber(i + 1, locale)}</span>
                </span>
                <h3 className="mt-4 text-lg">{step.title}</h3>
                <p className="mt-1 max-w-64 text-sm text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
          <Link href={`/${locale}/products`} className="btn btn-primary btn-lg mt-8 md:mt-10">
            {t.browse}
            <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
          </Link>
        </div>
      </section>

      {/* ── Import & export ────────────────────────────────── */}
      <section className={container}>
        <div className="surface grid overflow-hidden lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <figure className="relative min-h-56 sm:min-h-72 lg:min-h-full">
            <Image src={border.src} alt={t.slides[1]} fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
            <figcaption className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 text-xs text-white">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground/60 px-3 py-1.5 text-sm font-medium backdrop-blur-sm">
                <MapPin aria-hidden className="size-4" strokeWidth={2} />
                {t.slides[1]}
              </span>
              <span className="rounded-full bg-foreground/50 px-2.5 py-1 backdrop-blur-sm">
                {t.slideCredit}: {border.credit}
              </span>
            </figcaption>
          </figure>
          <div className="p-5 sm:p-8 xl:p-10">
            <p className="eyebrow">{t.tradeEyebrow}</p>
            <h2 className="heading-section mt-2">{t.tradeTitle}</h2>
            <p className="mt-3 text-muted-foreground">{t.tradeText}</p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-3">
              {dict.importExport.services.map((s, i) => {
                const Icon = tradeIcons[i] ?? Warehouse;
                return (
                  <li key={s.title} className="rounded-xl bg-muted p-4">
                    <Icon aria-hidden className="size-5 text-primary" strokeWidth={1.75} />
                    <h3 className="mt-2.5 text-[15px]">{s.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
                  </li>
                );
              })}
            </ul>
            <ol className="mt-6 grid gap-x-4 gap-y-3 border-t border-border pt-6 sm:grid-cols-2">
              {t.process.map((step, i) => (
                <li key={step.title} className="flex gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-on-primary">
                    {formatNumber(i + 1, locale)}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{step.title}</span>
                    <span className="block text-sm text-muted-foreground">{step.text}</span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`/${locale}/contact?topic=trade`} className="btn btn-primary btn-lg">
                {t.tradeCta}
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
              <Link href={`/${locale}/contact?topic=buying`} className="btn btn-outline btn-lg">
                {t.requestQuote}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Small icon eyebrow, heading, optional line and a link on the right (Megastore section header). */
function SectionHeading({
  icon: Icon,
  eyebrow,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  text?: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div>
        <p className="eyebrow">
          <Icon aria-hidden className="size-4" strokeWidth={2} />
          {eyebrow}
        </p>
        <h2 className="heading-section mt-1.5">{title}</h2>
        {text && <p className="mt-1.5 text-muted-foreground">{text}</p>}
      </div>
      {action && (
        <Link href={action.href} className="link-more">
          {action.label}
          <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
        </Link>
      )}
    </div>
  );
}
