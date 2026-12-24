import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  ExternalLink,
  MapPin,
  PackageSearch,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { site } from "@/config/site";
import { getCategories, getCategoryProducts } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { HERO_SLIDES } from "@/components/home/heroSlides";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/about", title: dict.about.title });
}

const container = "shell";
/** Demo photo (credited) until the client sends their own; swap it in heroSlides.ts. */
const photo = HERO_SLIDES.find((p) => p.id === "trucks") ?? HERO_SLIDES[0];
const serviceIcons: LucideIcon[] = [ArrowDownLeft, ArrowUpRight, Warehouse];

export default async function AboutPage() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.about;
  const name = site.name[locale];

  const categories = await getCategories(locale);
  // First page of each category (same cache as the category pages), for real product photos.
  const pages = await Promise.all(
    categories.map((c) => (c.productCount > 0 ? getCategoryProducts(c.slug, locale) : Promise.resolve(null))),
  );
  const covers = new Map<string, string>();
  categories.forEach((c, i) => {
    const src = pages[i]?.products.find((p) => p.imageUrl)?.imageUrl;
    if (src) covers.set(c.slug, src);
  });
  
  const count = (n: number) => (n === 1 ? dict.home.productOne : dict.home.productMany).replace("{n}", formatNumber(n, locale));
  const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapQuery)}`;

  // Only what a buyer needs to check the firm is real. Personal details stay off the site.
  const facts: { label: string; value: string }[] = [
    { label: t.firmName, value: name },
    { label: t.registrationNo, value: site.firmRegistration },
    { label: t.registeredWith, value: t.registeredWithValue },
    { label: t.taxLabel, value: t.taxValue },
    { label: t.address, value: dict.footer.address },
  ];

  return (
    <>
      {/* ── Hero: one wide photo under a green fade, straight under the header ── */}
      <section className="relative isolate overflow-hidden bg-primary-hover text-on-primary">
        <Image
          src={photo.src}
          alt=""
          fill
          sizes="100vw"
          preload
          className="-z-20 object-cover object-[70%_center]"
        />
        {/* Phones: fade from the bottom, where the text sits. Wider: fade from the left. */}
        <span
          aria-hidden
          className="absolute inset-0 -z-10 bg-linear-to-t from-primary-hover via-primary-hover/85 to-primary-hover/40 md:bg-linear-to-r md:from-primary-hover/95 md:via-primary-hover/75 md:to-primary-hover/10"
        />
        <div className={cn(container, "flex min-h-[26rem] flex-col justify-end pt-8 pb-16 md:min-h-[30rem] md:justify-center md:py-14 lg:min-h-[34rem]")}>
          <div className="max-w-2xl">
            <div className="[&_a]:text-white/75 [&_a:hover]:text-white [&_li]:text-white/75 [&_span[aria-current]]:text-white">
              <Breadcrumbs items={[{ label: dict.products.home, href: `/${locale}` }, { label: t.title }]} />
            </div>
            <p className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brass-light">
              <span aria-hidden className="block h-px w-8 bg-brass-light" />
              {t.eyebrow}
            </p>
            <h1 className="heading-hero mt-3">{t.title}</h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-white/90 md:text-lg">
              {t.intro.replace("{name}", name)}
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link href={`/${locale}/products`} className="btn btn-light btn-lg">
                {t.productsCta}
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
              <Link href={`/${locale}/contact`} className="btn btn-glass btn-lg">
                {t.contactCta}
              </Link>
            </div>
          </div>
        </div>
        {photo.credit && (
          <p className="absolute inset-x-4 bottom-3 text-right text-[11px] text-white/70 sm:left-auto sm:right-3 sm:bottom-2">
            {dict.home.slides[photo.id]} · {dict.home.slideCredit}: {photo.credit}
          </p>
        )}
      </section>

      <div className="page-stack pb-4 md:pb-0">
        {/* ── Who we are + where we are ──────────────────────── */}
        <section className={cn(container, "grid gap-4 md:gap-5 lg:grid-cols-12")}>
          <div className="surface p-6 md:p-10 lg:col-span-8">
            <p className="eyebrow">
              <Building2 aria-hidden className="size-4" strokeWidth={2} />
              {t.title}
            </p>
            <h2 className="heading-section mt-1.5">{t.storyTitle}</h2>
            <div className="mt-4 max-w-prose space-y-4 leading-relaxed text-muted-foreground md:text-lg">
              {t.storyText.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </div>

          <div className="flex flex-col rounded-2xl bg-sand p-6 md:p-8 lg:col-span-4">
            <span className="icon-well size-12 bg-card text-brass-deep">
              <MapPin aria-hidden className="size-6" strokeWidth={1.75} />
            </span>
            <h2 className="heading-section mt-4">{t.locationTitle}</h2>
            <p className="mt-2 font-medium">{dict.footer.address}</p>
            <p className="mt-1 text-muted-foreground">{t.locationText}</p>
            <a
              href={mapHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline mt-6 self-start lg:mt-auto"
            >
              {dict.contact.openMap}
              <ExternalLink aria-hidden className="size-4" strokeWidth={2} />
            </a>
          </div>
        </section>

        {/* ── What we do ─────────────────────────────────────── */}
        <section className={container}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
            <div>
              <p className="eyebrow">
                <Warehouse aria-hidden className="size-4" strokeWidth={2} />
                {dict.home.heroTag}
              </p>
              <h2 className="heading-section mt-1.5">{t.servicesTitle}</h2>
              <p className="mt-1.5 text-muted-foreground">{t.servicesText}</p>
            </div>
            <Link href={`/${locale}/contact?topic=trade`} className="link-more">
              {dict.home.tradeCta}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>
          </div>
          <ol className="mt-5 grid gap-3 md:mt-6 md:grid-cols-3 md:gap-4">
            {dict.importExport.services.map((s, i) => {
              const Icon = serviceIcons[i] ?? Warehouse;
              return (
                <li key={s.title} className="surface relative flex gap-4 p-5 md:block md:p-6">
                  <span
                    aria-hidden
                    className="absolute top-4 right-5 text-2xl md:top-5 md:right-6 md:text-3xl font-semibold text-brass/60 tabular-nums"
                  >
                    {formatNumber(i + 1, locale).padStart(2, formatNumber(0, locale))}
                  </span>
                  <span className="icon-well size-11 md:size-12">
                    <Icon aria-hidden className="size-6" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 pr-10 md:pr-0">
                    <h3 className="text-lg font-semibold md:mt-5">{s.title}</h3>
                    <p className="mt-1 text-muted-foreground">{s.text}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* ── What we supply ─────────────────────────────────── */}
        {categories.length > 0 && (
          <section className={container}>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
              <div>
                <p className="eyebrow">
                  <PackageSearch aria-hidden className="size-4" strokeWidth={2} />
                  {dict.nav.products}
                </p>
                <h2 className="heading-section mt-1.5">{t.rangeTitle}</h2>
                <p className="mt-1.5 text-muted-foreground">{t.rangeText}</p>
              </div>
              <Link href={`/${locale}/products`} className="link-more">
                {t.productsCta}
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
            </div>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 md:mt-6 lg:grid-cols-3 xl:grid-cols-4">
              {categories.map((c) => {
                const cover = covers.get(c.slug);
                return (
                  <li key={c.slug}>
                    <Link
                      href={`/${locale}/products/${c.slug}`}
                      className="surface lift group flex h-full items-center gap-3 p-2.5 pr-4 sm:gap-4 sm:p-3"
                    >
                      <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-primary-soft sm:size-16 text-primary">
                        {cover ? (
                          <Image
                            src={cover}
                            alt=""
                            fill
                            sizes="(min-width: 640px) 64px, 48px"
                            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                          />
                        ) : (
                          <CategoryIcon name={c.icon} aria-hidden className="size-6 sm:size-7" strokeWidth={1.5} />
                        )}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="leading-snug font-semibold group-hover:text-primary">{c.name}</span>
                        <span className="text-sm text-muted-foreground">{count(c.productCount)}</span>
                      </span>
                      <ArrowRight
                        aria-hidden
                        className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
                        strokeWidth={1.75}
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* ── Registration (FR-08) ───────────────────────────── */}
        <section aria-labelledby="about-registration" className={container}>
          <div className="surface grid overflow-hidden lg:grid-cols-12">
            <div className="border-b border-border bg-primary-soft/60 p-6 md:p-10 lg:col-span-4 lg:border-r lg:border-b-0">
              <span className="icon-well size-12 bg-primary text-on-primary">
                <BadgeCheck aria-hidden className="size-6" strokeWidth={1.75} />
              </span>
              <h2 id="about-registration" className="heading-section mt-4">
                {t.trustTitle}
              </h2>
              <p className="mt-2 text-muted-foreground">{t.trustText}</p>
            </div>
            <dl className="grid content-start sm:grid-cols-2 lg:col-span-8">
              {facts.map((r, i) => (
                <div
                  key={r.label}
                  className={cn(
                    "border-b border-border px-6 py-5 md:px-8",
                    // Two columns from sm up: a divider between them, and the last (address) spans both.
                    "sm:odd:border-r",
                    i === facts.length - 1 && "border-b-0 sm:col-span-2 sm:border-r-0",
                  )}
                >
                  <dt className="text-xs font-semibold tracking-wide text-brass-deep uppercase">{r.label}</dt>
                  <dd className="mt-1 font-medium">{r.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ── Call to action ─────────────────────────────────── */}
        <section className={container}>
          <div className="relative isolate flex flex-col gap-6 overflow-hidden rounded-2xl bg-primary-hover p-6 text-on-primary md:flex-row md:items-center md:justify-between md:p-10">
            <span
              aria-hidden
              className="absolute -top-20 -right-16 -z-10 size-64 rounded-full border-[28px] border-white/5 md:size-80"
            />
            <div>
              <h2 className="heading-section">{t.ctaTitle}</h2>
              <p className="mt-2 max-w-xl text-white/85">{t.ctaText}</p>
            </div>
            <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
              <Link href={`/${locale}/contact?topic=buying`} className="btn btn-light btn-lg">
                {t.contactCta}
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
              <Link href={`/${locale}/products`} className="btn btn-glass btn-lg">
                {t.productsCta}
              </Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
