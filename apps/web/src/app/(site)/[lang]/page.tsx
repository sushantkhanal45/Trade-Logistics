import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  FileText,
  Globe2,
  Layers,
  MapPin,
  MessageCircle,
  UserRound,
  Truck,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { getCategories, getCategoryProducts, type ProductSummary } from "@/lib/catalog";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { ProductCard } from "@/components/product/ProductCard";
import { HeroActions } from "@/components/home/HeroActions";
import { HeroStage } from "@/components/home/HeroStage";
import { HERO_SLIDES } from "@/components/home/heroSlides";
import { HeroSearch } from "@/components/home/HeroSearch";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { pageMetadata } from "@/lib/seo";
import { formatNumber } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import { getContactNumbers } from "@/lib/contact";
import { mainWhatsApp } from "@/lib/contact-numbers";
import { cn } from "@/lib/utils";

const trustIcons: LucideIcon[] = [Layers, Truck, Globe2];
const whyIcons: LucideIcon[] = [Layers, FileText, UserRound, MapPin];
const tradeIcons: LucideIcon[] = [ArrowDownLeft, ArrowUpRight, Warehouse];

const container = "mx-auto max-w-[1200px] px-4 md:px-6";
const primaryButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-md bg-primary px-6 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover";
const outlineButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-md border border-border bg-card px-6 font-semibold transition-colors duration-200 hover:border-primary hover:text-primary";
const glassButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-md bg-white/10 px-6 font-semibold text-white ring-1 ring-white/40 backdrop-blur-sm transition-colors duration-200 ring-inset hover:bg-white/20 hover:ring-white";
const textLink = "inline-flex min-h-11 shrink-0 items-center gap-1.5 font-semibold text-primary hover:underline";

export async function generateMetadata() {
  return pageMetadata({ path: "" });
}

export default async function HomePage() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.home;
  // Managed in the admin; cached with the catalogue and refreshed when it changes.
  const categories = await getCategories(locale);
  // First page of each category (same cache as the category pages), for photos and featured products.
  const pages = await Promise.all(
    categories.map((c) => (c.productCount > 0 ? getCategoryProducts(c.slug, locale) : Promise.resolve(null))),
  );

  const covers = new Map<string, string>();
  const featured: ProductSummary[] = [];
  categories.forEach((c, i) => {
    const products = pages[i]?.products ?? [];
    // The cover is the category's last photo and the featured product its first ready one,
    // so the category cards and the "Ready to order" row don't repeat the same pictures.
    const withPhoto = products.findLast((p) => p.imageUrl);
    if (withPhoto?.imageUrl) covers.set(c.slug, withPhoto.imageUrl);
    const ready = products.find((p) => p.cartAllowed && p.imageUrl);
    if (ready && featured.length < 8) featured.push(ready);
  });
  // Real product names the hero search types out as a hint.
  const searchExamples = [...new Set(featured.map((p) => p.name))].slice(0, 6);
  const rise = (ms: number) => ({ animationDelay: `${ms}ms` });

  // Bento grid: the first category takes 2×2 on large screens; the last tile widens to fill
  // the final row.
  const lgCells = categories.length + 3;
  const lgLastSpan = ({ 1: "lg:col-span-4", 2: "lg:col-span-3", 3: "lg:col-span-2" } as const)[
    (lgCells % 4) as 1 | 2 | 3
  ];
  const mainNumber = mainWhatsApp(await getContactNumbers());
  const whatsapp = whatsappLink(mainNumber, dict.whatsapp.greeting);
  const whatsappQuote = whatsappLink(mainNumber, t.whatsappQuote);
  const count = (n: number) => (n === 1 ? t.productOne : t.productMany).replace("{n}", formatNumber(n, locale));
  // Latin headings are set tight; Devanagari needs room for vowel signs above and below.
  const headingType = locale === "ne" ? "leading-[1.35]" : "leading-tight tracking-tight";

  return (
    <>
      {/* ── Hero ───────────────────────────────────────────── */}
      <HeroStage
        slides={HERO_SLIDES}
        captions={t.slides}
        labels={{
          pause: t.slidePause,
          play: t.slidePlay,
          photo: t.slidePhoto,
          credit: t.slideCredit,
          controls: t.slideControls,
        }}
        footer={
          <ul style={rise(700)} className="hero-rise flex flex-col gap-3 text-sm sm:flex-row sm:flex-wrap sm:gap-x-8">
            {t.trustBar.map((item, i) => {
              const Icon = trustIcons[i];
              return (
                <li key={item} className="flex items-center gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full ring-1 ring-brass-light/40">
                    <Icon aria-hidden className="size-4 text-brass-light" strokeWidth={1.75} />
                  </span>
                  <span className="font-medium">{item}</span>
                </li>
              );
            })}
          </ul>
        }
      >
        <div className={cn(container, "grid grid-cols-1 items-center gap-10 py-14 md:py-20 lg:grid-cols-12 lg:gap-12 lg:py-24")}>
          <div className="min-w-0 lg:col-span-7">
            <p style={rise(0)} className="hero-rise inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold tracking-wide text-brass-light uppercase">
              <span className="inline-flex items-center gap-1.5">
                <MapPin aria-hidden className="size-4" strokeWidth={2} />
                {t.eyebrow}
              </span>
              <span aria-hidden className="h-3.5 w-px bg-white/30" />
              <span>{t.heroTag}</span>
            </p>
            <h1
              style={rise(120)}
              className={cn(
                "hero-rise mt-5 text-4xl text-balance sm:text-5xl lg:text-6xl",
                locale === "ne" ? "leading-[1.3] font-semibold" : "leading-[1.05] font-medium tracking-tight",
              )}
            >
              {t.heroTitle}
            </h1>
            <p style={rise(240)} className="hero-rise mt-6 max-w-xl text-lg text-white/85 md:text-xl">
              {t.heroText}
            </p>
            <ul style={rise(340)} className="hero-rise mt-7 grid gap-2.5 text-white/90 sm:grid-cols-3 sm:gap-4">
              {t.heroPoints.map((point) => (
                <li key={point} className="flex items-start gap-2 text-sm">
                  <BadgeCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-olive-light" strokeWidth={2} />
                  {point}
                </li>
              ))}
            </ul>
            <div style={rise(440)} className="hero-rise mt-9 flex flex-wrap gap-3">
              <Link
                href={`/${locale}/contact?topic=buying`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-card px-6 font-semibold text-primary transition-colors duration-200 hover:bg-muted"
              >
                {t.requestQuote}
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
              {/* PRD: WhatsApp is the second hero action; until the number is set, the contact page. */}
              {whatsapp ? (
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={glassButton}>
                  <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
                  {t.whatsapp}
                </a>
              ) : (
                <Link href={`/${locale}/contact`} className={glassButton}>
                  <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
                  {t.contactUs}
                </Link>
              )}
            </div>
          </div>

          <div style={rise(560)} className="hero-rise min-w-0 lg:col-span-5">
            <HeroActions
              label={t.heroActions}
              tabs={[
                {
                  label: t.ways[0].title,
                  panel: (
                    <>
                      <p className="font-semibold">{t.findTitle}</p>
                      <div className="mt-3">
                        <HeroSearch
                          action={`/${locale}/products`}
                          label={dict.products.searchLabel}
                          button={dict.products.search}
                          placeholder={dict.products.searchPlaceholder}
                          examples={searchExamples}
                        />
                      </div>
                      {categories.length > 0 && (
                        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                          <span className="mr-1 text-muted-foreground">{t.popular}</span>
                          {categories.slice(0, 4).map((c) => (
                            <Link
                              key={c.slug}
                              href={`/${locale}/products/${c.slug}`}
                              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border px-3 transition-colors duration-200 hover:border-primary hover:text-primary"
                            >
                              <CategoryIcon name={c.icon} aria-hidden className="size-3.5" strokeWidth={1.75} />
                              {c.name}
                            </Link>
                          ))}
                        </div>
                      )}
                    </>
                  ),
                },
                {
                  label: t.ways[1].title,
                  panel: (
                    <HeroPanel
                      title={t.quoteTitle}
                      text={t.quoteText}
                      points={t.quotePoints}
                      href={`/${locale}/contact?topic=buying`}
                      cta={t.requestQuote}
                    />
                  ),
                },
                {
                  label: t.ways[2].title,
                  panel: (
                    <HeroPanel
                      title={t.ways[2].title}
                      text={t.ways[2].text}
                      points={t.tradePoints}
                      href={`/${locale}/contact?topic=trade`}
                      cta={t.tradeInquiry}
                    />
                  ),
                },
              ]}
            />
          </div>
        </div>
      </HeroStage>

      {/* ── Categories ─────────────────────────────────────── */}
      <section className={cn(container, "py-16 md:py-24")}>
        <div className="reveal flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className={cn("text-2xl font-semibold md:text-3xl", headingType)}>{t.categoriesTitle}</h2>
            <p className="mt-2 text-muted-foreground">{t.categoriesText}</p>
          </div>
          {categories.length > 0 && (
            <Link href={`/${locale}/products`} className={textLink}>
              {t.viewAll}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>
          )}
        </div>

        {categories.length > 0 ? (
          <ul className="mt-10 grid auto-rows-[170px] grid-cols-2 gap-3 sm:auto-rows-[200px] md:gap-4 lg:auto-rows-[220px] lg:grid-cols-4">
            {categories.map((c, i) => {
              const cover = covers.get(c.slug);
              const big = i === 0;
              const last = i === categories.length - 1;
              return (
                <li
                  key={c.slug}
                  className={cn(
                    "reveal",
                    big && "col-span-2 lg:row-span-2",
                    last && categories.length % 2 === 0 && "col-span-2 lg:col-span-1",
                    last && lgLastSpan,
                  )}
                >
                  <Link
                    href={`/${locale}/products/${c.slug}`}
                    className="group relative flex size-full flex-col justify-end overflow-hidden rounded-xl bg-primary-hover text-white"
                  >
                    {cover ? (
                      <Image
                        src={cover}
                        alt=""
                        fill
                        sizes={big ? "(min-width: 1024px) 600px, 100vw" : "(min-width: 1024px) 300px, 50vw"}
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                    ) : (
                      <span className="absolute inset-0 grid place-items-center text-white/30">
                        <CategoryIcon name={c.icon} className="size-14" />
                      </span>
                    )}
                    <span aria-hidden className="absolute inset-0 bg-linear-to-t from-foreground/90 via-foreground/30 to-transparent" />
                    <span
                      aria-hidden
                      className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-white/15 opacity-0 backdrop-blur-sm transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
                    >
                      <ArrowUpRight className="size-4" strokeWidth={2} />
                    </span>
                    <span className="relative flex items-end gap-3 p-4 md:p-5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-white/15 backdrop-blur-sm">
                        <CategoryIcon name={c.icon} aria-hidden className="size-[18px]" />
                      </span>
                      <span className="min-w-0">
                        <span className={cn("block leading-snug font-semibold", big && "font-serif text-2xl md:text-3xl")}>
                          {c.name}
                        </span>
                        <span className="mt-0.5 block text-sm text-white/80">{count(c.productCount)}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          // Shown until the admin adds categories.
          <div className="mt-8 flex flex-col items-start gap-5 rounded-lg border border-dashed border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between md:p-8">
            <p className="max-w-xl text-muted-foreground">{t.categoriesEmpty}</p>
            <Link href={`/${locale}/contact?topic=buying`} className={cn(primaryButton, "shrink-0")}>
              {t.requestQuote}
            </Link>
          </div>
        )}
      </section>

      {/* ── Import & export ────────────────────────────────── */}
      <section className="bg-primary-hover text-on-primary">
        <div className={cn(container, "grid gap-10 py-16 md:py-24 lg:grid-cols-12 lg:items-center lg:gap-14")}>
          <figure className="reveal relative lg:col-span-5">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl lg:aspect-[4/5]">
              <Image
                src={HERO_SLIDES[1].src}
                alt={t.slides[1]}
                fill
                sizes="(min-width: 1024px) 460px, 100vw"
                className="object-cover"
              />
              <span aria-hidden className="absolute inset-0 bg-linear-to-t from-primary-hover/70 to-transparent" />
              <span className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium backdrop-blur-sm">
                <MapPin aria-hidden className="size-4" strokeWidth={2} />
                {t.slides[1]}
              </span>
            </div>
            <figcaption className="mt-2 text-xs text-white/60">
              {t.slideCredit}: {HERO_SLIDES[1].credit}
            </figcaption>
          </figure>

          <div className="reveal lg:col-span-7">
            <p className="flex items-center gap-3 text-sm font-semibold tracking-wide text-brass-light uppercase">
              <span aria-hidden className="h-px w-8 bg-brass-light" />
              {t.tradeEyebrow}
            </p>
            <h2 className={cn("mt-4 text-3xl text-balance md:text-4xl", headingType)}>{t.tradeTitle}</h2>
            <p className="mt-4 max-w-xl text-lg text-white/85">{t.tradeText}</p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-3">
              {dict.importExport.services.map((s, i) => {
                const Icon = tradeIcons[i];
                return (
                  <li key={s.title} className="rounded-lg bg-white/[0.06] p-4 ring-1 ring-white/10">
                    <Icon aria-hidden className="size-5 text-brass-light" strokeWidth={1.75} />
                    <h3 className="mt-3 font-semibold">{s.title}</h3>
                    <p className="mt-1 text-sm text-white/80">{s.text}</p>
                  </li>
                );
              })}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={`/${locale}/import-export`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-card px-6 font-semibold text-primary transition-colors duration-200 hover:bg-muted"
              >
                {t.tradeCta}
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
              <Link href={`/${locale}/contact?topic=buying`} className={glassButton}>
                {t.requestQuote}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Ready to order ─────────────────────────────────── */}
      {featured.length >= 4 && (
        <section className={cn(container, "py-16 md:py-24")}>
          <div className="reveal flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className={cn("text-2xl font-semibold md:text-3xl", headingType)}>{t.featuredTitle}</h2>
              <p className="mt-2 text-muted-foreground">{t.featuredText}</p>
            </div>
            <Link href={`/${locale}/products`} className={textLink}>
              {t.viewAll}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
            {featured.slice(0, featured.length >= 8 ? 8 : 4).map((p) => (
              <li key={p.id} className="reveal">
                <ProductCard product={p} locale={locale} dict={dict} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── Trade and fulfilment process ──────────────────── */}
      <section className="bg-sand">
        <div className={cn(container, "py-16 md:py-24")}>
          <div className="reveal max-w-2xl">
            <p className="flex items-center gap-3 text-sm font-semibold tracking-wide text-brass-deep uppercase">
              <span aria-hidden className="h-px w-8 bg-brass" />
              {t.processEyebrow}
            </p>
            <h2 className={cn("mt-4 text-3xl md:text-4xl", headingType)}>{t.processTitle}</h2>
            <p className="mt-3 text-muted-foreground">{t.processText}</p>
          </div>
          <ol className="mt-12 grid gap-0 md:grid-cols-4 md:gap-8">
            {t.process.map((step, i) => (
              <li
                key={step.title}
                className="reveal relative border-l border-brass/40 pb-10 pl-8 last:pb-0 md:border-t md:border-l-0 md:pt-8 md:pb-0 md:pl-0"
              >
                <span
                  aria-hidden
                  className="absolute top-0 -left-[5px] size-2.5 rounded-full bg-brass md:-top-[5px] md:left-0"
                />
                <span className="block font-serif text-4xl leading-none font-semibold text-brass">
                  {formatNumber(i + 1, locale).padStart(2, formatNumber(0, locale))}
                </span>
                <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
          <div className="reveal mt-12 flex flex-wrap gap-3 border-t border-brass/30 pt-8">
            <Link href={`/${locale}/contact?topic=buying`} className={primaryButton}>
              {t.requestQuote}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>
            <Link href={`/${locale}/contact?topic=trade`} className={outlineButton}>
              {t.tradeInquiry}
            </Link>
          </div>
        </div>
      </section>

      {/* ── Why buy from us ────────────────────────────────── */}
      <section className={cn(container, "py-16 md:py-24")}>
        <div className="reveal max-w-2xl">
          <p className="flex items-center gap-3 text-sm font-semibold tracking-wide text-brass-deep uppercase">
            <span aria-hidden className="h-px w-8 bg-brass" />
            {t.whyTitle}
          </p>
          <h2 className={cn("mt-4 text-3xl text-balance md:text-4xl", headingType)}>{t.whyText}</h2>
        </div>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 md:gap-5">
          {t.why.map((point, i) => {
            const Icon = whyIcons[i];
            return (
              <li
                key={point.title}
                className="reveal group rounded-xl border border-border bg-card p-6 transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-[0_20px_40px_-24px_rgb(18_28_22/0.35)]"
              >
                <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-on-primary">
                  <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                </span>
                <h3 className="mt-6 text-lg font-semibold">{point.title}</h3>
                <p className="mt-2 text-muted-foreground">{point.text}</p>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ── Bulk quote: full-width photo band ─────────────── */}
      <section className="relative isolate overflow-hidden bg-foreground text-white">
        <Image
          src={HERO_SLIDES[2].src}
          alt=""
          fill
          sizes="100vw"
          className="-z-20 object-cover"
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-r from-foreground/95 via-foreground/80 to-foreground/50" />
        <div className={cn(container, "reveal grid gap-10 py-20 md:py-28 lg:grid-cols-12 lg:items-end")}>
          <div className="lg:col-span-7">
            <FileText aria-hidden className="size-8 text-brass-light" strokeWidth={1.5} />
            <h2 className={cn("mt-5 text-4xl text-balance md:text-5xl", headingType)}>{t.quoteTitle}</h2>
            <p className="mt-4 max-w-xl text-lg text-white/85">{t.quoteText}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                href={`/${locale}/contact?topic=buying`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-card px-6 font-semibold text-primary transition-colors duration-200 hover:bg-muted"
              >
                {t.requestQuote}
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
              {whatsappQuote ? (
                <a href={whatsappQuote} target="_blank" rel="noopener noreferrer" className={glassButton}>
                  <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
                  {t.whatsapp}
                </a>
              ) : (
                <Link href={`/${locale}/contact`} className={glassButton}>
                  <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
                  {t.contactUs}
                </Link>
              )}
            </div>
          </div>
          <div className="rounded-xl bg-white/[0.07] p-6 ring-1 ring-white/15 backdrop-blur-sm lg:col-span-5">
            <h3 className="text-lg font-semibold">{t.contactTitle}</h3>
            <p className="mt-2 text-white/80">{t.contactText}</p>
            <p className="mt-4 flex items-start gap-2 text-sm text-white/80">
              <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
              {dict.footer.address}
            </p>
            <Link
              href={`/${locale}/contact`}
              className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline"
            >
              {dict.footer.contactPage}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>
          </div>
        </div>
        <p className={cn(container, "pb-4 text-xs text-white/50")}>
          {t.slideCredit}: {HERO_SLIDES[2].credit}
        </p>
      </section>
    </>
  );
}

/** One of the hero card's text tabs: a short line, three numbered points and a button. */
function HeroPanel({
  title,
  text,
  points,
  href,
  cta,
}: {
  title: string;
  text: string;
  points: string[];
  href: string;
  cta: string;
}) {
  return (
    <>
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      <ol className="mt-4 space-y-2.5">
        {points.map((point, i) => (
          <li key={point} className="flex items-start gap-3 text-sm">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              {i + 1}
            </span>
            <span className="pt-0.5">{point}</span>
          </li>
        ))}
      </ol>
      <Link href={href} className={cn(primaryButton, "mt-5 w-full")}>
        {cta}
        <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
      </Link>
    </>
  );
}
