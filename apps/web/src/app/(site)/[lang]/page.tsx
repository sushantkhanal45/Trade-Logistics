import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ShoppingCart,
  Download,
  FileText,
  Plane,
  Ship,
  Sparkles,
  Truck,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { getCategories, getCategoryProducts, type ProductSummary } from "@/lib/catalog";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { ProductCard } from "@/components/product/ProductCard";
import { TRADE_PHOTO } from "@/components/content/sitePhotos";
import { CargoScene } from "@/components/home/CargoScene";
import { HomeHero } from "@/components/home/HomeHero";
import { WhatsAppIcon } from "@/components/layout/WhatsAppIcon";
import { site } from "@/config/site";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { pageMetadata } from "@/lib/seo";
import { formatNumber } from "@/lib/format";
import { getContactNumbers, getSocialLinks } from "@/lib/contact";
import { mainCall } from "@/lib/contact-numbers";
import { siteUrl } from "@/lib/site-url";
import { businessJsonLd } from "@/lib/structured-data";
import { JsonLd } from "@/components/seo/JsonLd";
import { cn } from "@/lib/utils";

const tradeIcons: LucideIcon[] = [ArrowDownLeft, ArrowUpRight, Warehouse];
/** Road, sea and air, in the order of the cargo section's text. */
const cargoIcons: LucideIcon[] = [Truck, Ship, Plane];

/** Soft backgrounds for the round category icons, cycled in category order. */
const iconTints = ["bg-primary-soft", "bg-sand", "bg-mist", "bg-muted"];

const container = "shell";

function DownloadIcon({ className }: { className?: string }) {
  return <Download aria-hidden className={className} strokeWidth={2} />;
}

function FormIcon({ className }: { className?: string }) {
  return <FileText aria-hidden className={className} strokeWidth={2} />;
}

/** Icons for the "Not ready to pay?" options, in order: WhatsApp, download, form. */
const noPayIcons = [WhatsAppIcon, DownloadIcon, FormIcon];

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
  const count = (n: number) => (n === 1 ? t.productOne : t.productMany).replace("{n}", formatNumber(n, locale));

  return (
    <>
      {/* For search engines: the business, its address, phone and social pages. */}
      <JsonLd data={businessJsonLd({ locale, origin: siteUrl, phone: mainCall(numbers), social })} />
      {/* Full-width cover, straight under the header; the sections below keep the page width. */}
      <HomeHero
        locale={locale}
        t={t}
        registration={`${dict.about.registrationNo} ${site.firmRegistration}`}
        loads={categories.slice(0, 8).map((c) => ({ href: `/${locale}/products/${c.slug}`, name: c.name, icon: c.icon }))}
      />

      <div className="page-stack">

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
            <ol className="relative mx-auto mt-6 grid max-w-5xl gap-4 sm:mt-8 sm:grid-cols-2 sm:gap-6 md:mt-10 md:gap-8 lg:grid-cols-4">
              {/* Line joining the four numbers when they sit in one row. */}
              <span aria-hidden className="absolute top-8 right-[12.5%] left-[12.5%] hidden h-px bg-border lg:block" />
              {t.steps.map((step, i) => (
                <li key={step.title} className="relative flex items-start gap-4 text-left sm:flex-col sm:items-center sm:gap-0 sm:text-center">
                  <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-card text-primary shadow-(--shadow-lift) sm:size-16">
                    <span className="text-base font-bold sm:text-xl">{formatNumber(i + 1, locale)}</span>
                  </span>
                  <div>
                    <h3 className="text-base sm:mt-4 sm:text-lg">{step.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground sm:mx-auto sm:max-w-64">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Link href={`/${locale}/products`} className="btn btn-primary btn-lg mt-8 md:mt-10">
              {t.browse}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>

            {/* What a buyer can do from the cart instead of paying now. */}
            <div className="mx-auto mt-8 max-w-5xl rounded-2xl bg-card p-5 text-left ring-1 ring-border sm:p-6 md:mt-10">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h3 className="text-lg">{t.noPay.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{t.noPay.text}</p>
                </div>
                <Link href={`/${locale}/cart`} className="link-more shrink-0">
                  {t.noPay.cta}
                  <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
                </Link>
              </div>
              <ul className="mt-5 grid gap-3 sm:grid-cols-3">
                {t.noPay.options.map((option, i) => {
                  const Icon = noPayIcons[i % noPayIcons.length];
                  return (
                    <li key={option.title} className="flex items-start gap-3 rounded-xl bg-mist p-4">
                      <span
                        className={cn(
                          "grid size-9 shrink-0 place-items-center rounded-full text-white",
                          i === 0 ? "bg-whatsapp" : i === 1 ? "bg-primary" : "bg-brass-deep",
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <div>
                        <p className="font-semibold">{option.title}</p>
                        <p className="mt-0.5 text-sm text-muted-foreground">{option.text}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

        {/* ── Import & export ────────────────────────────────── */}
        <section className={container}>
          <div className="surface grid overflow-hidden lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <figure className="relative min-h-56 sm:min-h-72 lg:min-h-full">
              <Image src={TRADE_PHOTO.src} alt={t.tradePhotoAlt} fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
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

        {/* ── Cargo and shipping ─────────────────────────────── */}
        <section className={container}>
          <CargoScene
            labels={{ pause: t.heroPause, play: t.heroPlay }}
            sky={
              <>
                <p className="eyebrow text-gold">{t.cargo.eyebrow}</p>
                <h2 className="mt-2 text-[1.75rem] leading-tight text-balance text-white md:text-[2.5rem]">{t.cargo.title}</h2>
                <p className="mt-4 text-white/85 md:text-lg">{t.cargo.text}</p>
                <Link href={`/${locale}/contact?topic=trade`} className="btn btn-lg mt-7 bg-gold text-primary-hover hover:brightness-105">
                  {t.cargo.cta}
                  <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
                </Link>
              </>
            }
            sea={
              <ul className="grid gap-3 sm:grid-cols-3 lg:gap-4">
                {t.cargo.modes.map((m, i) => {
                  const Icon = cargoIcons[i] ?? Truck;
                  return (
                    <li key={m.title} className="flex gap-3 rounded-2xl bg-white/[0.13] p-4 ring-1 ring-white/20 ring-inset sm:block lg:p-5">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gold text-primary-hover">
                        <Icon aria-hidden className="size-5" strokeWidth={2} />
                      </span>
                      <div>
                        <h3 className="text-base text-white sm:mt-3">{m.title}</h3>
                        <p className="mt-1 text-sm text-white/80">{m.text}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            }
          />
        </section>
      </div>
    </>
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
