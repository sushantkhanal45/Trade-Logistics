import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  FileText,
  Layers,
  MapPin,
  UserRound,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { site } from "@/config/site";
import { getCategories, getCategoryProducts } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/about", title: dict.about.title });
}

const container = "mx-auto max-w-[1200px] px-4 md:px-6";
const serviceIcons: LucideIcon[] = [ArrowDownLeft, ArrowUpRight, Warehouse];
const whyIcons: LucideIcon[] = [Layers, FileText, UserRound, MapPin];

export default async function AboutPage() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.about;
  const name = site.name[locale];

  const categories = await getCategories(locale);
  // First page of each category (cached with the catalogue) for a few real product photos.
  const pages = await Promise.all(
    categories.slice(0, 6).map((c) => (c.productCount > 0 ? getCategoryProducts(c.slug, locale) : Promise.resolve(null))),
  );
  const photos = pages
    .map((p) => p?.products.find((x) => x.imageUrl)?.imageUrl)
    .filter((u): u is string => Boolean(u))
    .slice(0, 4);

  const num = (n: number) => formatNumber(n, locale);
  const totalProducts = categories.reduce((sum, c) => sum + c.productCount, 0);
  // Latin headings are set tight; Devanagari needs room for vowel signs above and below.
  const headingType = locale === "ne" ? "leading-[1.35]" : "leading-tight tracking-tight";
  const h2 = cn("text-2xl font-semibold md:text-3xl", headingType);

  // Only what a buyer needs to check the firm is real. Personal details stay off the site.
  const facts: { label: string; value: string }[] = [
    { label: t.firmName, value: name },
    { label: t.address, value: dict.footer.address },
    { label: t.registeredWith, value: t.registeredWithValue },
    { label: t.registrationNo, value: site.firmRegistration },
    { label: t.taxLabel, value: t.taxValue },
  ];

  const stats = [
    categories.length > 0 && {
      value: num(categories.length),
      label: (categories.length === 1 ? dict.products.categoryOne : dict.products.categoryMany).replace("{n}", "").trim(),
    },
    totalProducts > 0 && {
      value: num(totalProducts),
      label: (totalProducts === 1 ? dict.products.productOne : dict.products.productMany).replace("{n}", "").trim(),
    },
  ].filter((s): s is { value: string; label: string } => Boolean(s));

  return (
    <>
      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="bg-primary-hover text-on-primary">
        <div className={cn(container, "grid gap-10 py-12 md:py-16 lg:grid-cols-12 lg:items-center lg:gap-12 lg:py-20")}>
          <div className="animate-rise lg:col-span-7">
            <div className="[&_a]:text-white/75 [&_a:hover]:text-white [&_li]:text-white/75 [&_span[aria-current]]:text-white">
              <Breadcrumbs items={[{ label: dict.products.home, href: `/${locale}` }, { label: t.title }]} />
            </div>
            <p className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-medium ring-1 ring-white/20">
              <MapPin aria-hidden className="size-4" strokeWidth={1.75} />
              {t.eyebrow}
            </p>
            <h1 className={cn("mt-5 text-4xl font-bold text-balance md:text-5xl", headingType)}>{t.title}</h1>
            <p className="mt-5 max-w-xl text-lg text-white/90">{t.intro.replace("{name}", name)}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={`/${locale}/products`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-card px-6 font-semibold text-primary-hover transition-colors duration-200 hover:bg-muted"
              >
                {t.productsCta}
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
              <Link
                href={`/${locale}/contact`}
                className="inline-flex h-12 items-center justify-center rounded-md px-6 font-semibold ring-1 ring-white/50 ring-inset transition-colors duration-200 hover:bg-white/10 hover:ring-white"
              >
                {t.contactCta}
              </Link>
            </div>
          </div>

          {/* A few of the firm's own goods. */}
          {photos.length === 4 && (
            <div aria-hidden className="hidden grid-cols-2 gap-3 lg:col-span-5 lg:grid">
              {photos.map((src, i) => (
                <div
                  key={src}
                  className={cn(
                    "relative aspect-square overflow-hidden rounded-xl bg-primary ring-1 ring-white/10",
                    i % 2 === 1 && "translate-y-6",
                  )}
                >
                  <Image src={src} alt="" fill sizes="240px" preload={i < 2} className="object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── Who we are ─────────────────────────────────────── */}
      <section className={cn(container, "grid gap-10 py-16 md:py-24 lg:grid-cols-12 lg:gap-12")}>
        <div className="lg:col-span-4">
          <h2 className={h2}>{t.storyTitle}</h2>
        </div>
        <div className="lg:col-span-8">
          <div className="max-w-prose space-y-4 text-lg leading-relaxed text-muted-foreground">
            {t.storyText.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          {stats.length > 0 && (
            <dl className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col-reverse rounded-xl border border-border bg-card p-5">
                  <dt className="mt-1 text-sm text-muted-foreground">{s.label}</dt>
                  <dd className="text-3xl font-bold tabular-nums text-primary md:text-4xl">{s.value}</dd>
                </div>
              ))}
              <div className="col-span-2 flex flex-col-reverse rounded-xl border border-border bg-card p-5 sm:col-span-1">
                <dt className="mt-1 text-sm text-muted-foreground">{dict.home.credentials[2].text}</dt>
                <dd className="text-xl font-bold text-primary md:text-2xl">{dict.home.credentials[2].title}</dd>
              </div>
            </dl>
          )}
        </div>
      </section>

      {/* ── What we do ─────────────────────────────────────── */}
      <section className="border-y border-border bg-card">
        <div className={cn(container, "py-16 md:py-24")}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className={h2}>{t.servicesTitle}</h2>
              <p className="mt-2 text-muted-foreground">{t.servicesText}</p>
            </div>
            <Link
              href={`/${locale}/import-export`}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 font-semibold text-primary hover:underline"
            >
              {dict.home.tradeCta}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>
          </div>
          <ul className="mt-10 grid gap-4 md:grid-cols-3 md:gap-5">
            {dict.importExport.services.map((s, i) => {
              const Icon = serviceIcons[i] ?? Warehouse;
              return (
                <li key={s.title} className="rounded-lg border border-border bg-background p-6">
                  <span className="grid size-11 place-items-center rounded-md bg-primary text-on-primary">
                    <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                  </span>
                  <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-1 text-muted-foreground">{s.text}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ── What we supply ─────────────────────────────────── */}
      {categories.length > 0 && (
        <section className={cn(container, "py-16 md:py-24")}>
          <h2 className={h2}>{t.rangeTitle}</h2>
          <p className="mt-2 text-muted-foreground">{t.rangeText}</p>
          <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/${locale}/products/${c.slug}`}
                  className="group flex h-full items-center gap-3 rounded-lg border border-border bg-card p-4 transition-[border-color,box-shadow] duration-200 hover:border-primary/50 hover:shadow-[0_14px_34px_-18px_rgb(15_23_42/0.3)]"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                    <CategoryIcon name={c.icon} className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1 font-medium leading-snug transition-colors duration-200 group-hover:text-primary">
                    {c.name}
                  </span>
                  <ArrowRight
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
                    strokeWidth={1.75}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── Why buyers work with us ────────────────────────── */}
      <section className={cn("border-t border-border", categories.length === 0 && "border-t-0")}>
        <div className={cn(container, "grid gap-10 py-16 md:py-24 lg:grid-cols-12 lg:gap-12")}>
          <div className="lg:col-span-4">
            <h2 className={h2}>{t.whyTitle}</h2>
            <p className="mt-3 text-muted-foreground">{dict.home.whyText}</p>
          </div>
          <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:col-span-8">
            {dict.home.why.map((point, i) => {
              const Icon = whyIcons[i] ?? Layers;
              return (
                <li key={point.title} className="flex gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                    <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                  </span>
                  <div>
                    <h3 className="font-semibold">{point.title}</h3>
                    <p className="mt-1 text-muted-foreground">{point.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ── Registration (FR-08) ───────────────────────────── */}
      <section aria-labelledby="about-registration" className={cn(container, "pb-16 md:pb-24")}>
        <div className="grid overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-12">
          <div className="border-b border-border bg-muted/60 p-6 md:p-10 lg:col-span-5 lg:border-r lg:border-b-0">
            <span className="grid size-12 place-items-center rounded-lg bg-primary text-on-primary">
              <BadgeCheck aria-hidden className="size-6" strokeWidth={1.75} />
            </span>
            <h2 id="about-registration" className={cn("mt-5", h2)}>
              {t.trustTitle}
            </h2>
            <p className="mt-3 text-muted-foreground">{t.trustText}</p>
          </div>
          <dl className="divide-y divide-border px-6 py-2 md:px-10 md:py-4 lg:col-span-7">
            {facts.map((r) => (
              <div key={r.label} className="grid gap-1 py-4 sm:grid-cols-[170px_1fr] sm:gap-6">
                <dt className="text-sm text-muted-foreground">{r.label}</dt>
                <dd className="font-medium">{r.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── Call to action ─────────────────────────────────── */}
      <section className={cn(container, "pb-8 md:pb-0")}>
        <div className="relative isolate flex flex-col gap-6 overflow-hidden rounded-xl bg-primary-hover p-6 text-on-primary md:flex-row md:items-center md:justify-between md:p-10">
          <span
            aria-hidden
            className="absolute -right-16 -top-20 -z-10 size-64 rounded-full border-[28px] border-white/5 md:size-80"
          />
          <div>
            <h2 className={cn("text-2xl font-semibold md:text-3xl", headingType)}>{t.ctaTitle}</h2>
            <p className="mt-2 max-w-xl text-white/85">{t.ctaText}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href={`/${locale}/contact?topic=buying`}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-card px-6 font-semibold text-primary-hover transition-colors duration-200 hover:bg-muted"
            >
              {dict.products.requestQuote}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>
            <Link
              href={`/${locale}/contact`}
              className="inline-flex h-12 items-center justify-center rounded-md px-6 font-semibold ring-1 ring-white/50 ring-inset transition-colors duration-200 hover:bg-white/10 hover:ring-white"
            >
              {t.contactCta}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
