import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  FileText,
  Globe2,
  Layers,
  MapPin,
  MessageCircle,
  ShieldCheck,
  ShoppingCart,
  UserRound,
  Wallet,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { getCategories, getCategoryProducts, type ProductSummary } from "@/lib/catalog";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { ProductCard } from "@/components/product/ProductCard";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { pageMetadata } from "@/lib/seo";
import { formatNumber } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import { getContactNumbers } from "@/lib/contact";
import { mainWhatsApp } from "@/lib/contact-numbers";
import { cn } from "@/lib/utils";

const credentialIcons: LucideIcon[] = [BadgeCheck, ShieldCheck, Globe2, Wallet];
const whyIcons: LucideIcon[] = [Layers, FileText, UserRound, MapPin];
const tradeIcons: LucideIcon[] = [ArrowDownLeft, ArrowUpRight, Warehouse];
const wayIcons: LucideIcon[] = [ShoppingCart, FileText, Globe2];

const container = "mx-auto max-w-[1200px] px-4 md:px-6";
const primaryButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-md bg-primary px-6 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover";
const outlineButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-md border border-border bg-card px-6 font-semibold transition-colors duration-200 hover:border-primary hover:text-primary";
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
  const heroTiles = categories.filter((c) => covers.has(c.slug)).slice(0, 3);

  const whatsapp = whatsappLink(mainWhatsApp(await getContactNumbers()), dict.whatsapp.greeting);
  const count = (n: number) => (n === 1 ? t.productOne : t.productMany).replace("{n}", formatNumber(n, locale));
  // Latin headings are set tight; Devanagari needs room for vowel signs above and below.
  const headingType = locale === "ne" ? "leading-[1.35]" : "leading-tight tracking-tight";
  const wayHrefs = [`/${locale}/products`, `/${locale}/quote`, `/${locale}/import-export`];
  const wayPoints = [t.steps.map((s) => s.title), t.quotePoints, t.tradePoints];

  return (
    <>
      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="border-b border-border bg-card">
        <div className={cn(container, "grid gap-10 py-12 md:py-16 lg:grid-cols-12 lg:items-center lg:gap-14 lg:py-20")}>
          <div className="animate-rise lg:col-span-6">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
              <MapPin aria-hidden className="size-4" strokeWidth={1.75} />
              {t.eyebrow}
            </p>
            <h1 className={cn("mt-5 text-4xl font-bold text-balance md:text-5xl lg:text-[3.25rem]", headingType)}>
              {t.heroTitle}
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">{t.heroText}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`/${locale}/quote`} className={primaryButton}>
                {t.requestQuote}
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
              <Link href={`/${locale}/products`} className={outlineButton}>
                {t.browse}
              </Link>
            </div>
            <ul className="mt-8 grid gap-2.5 text-sm">
              {t.heroPoints.map((point) => (
                <li key={point} className="flex items-center gap-2.5">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
            {/* PRD: WhatsApp is the hero's second call to action, once the number is set. */}
            {whatsapp && (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex min-h-11 items-center gap-2 font-medium text-primary hover:underline"
              >
                <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
                {t.whatsapp}
              </a>
            )}
          </div>

          {/* Real catalogue photos, one per category; hidden until there are at least three. */}
          {heroTiles.length === 3 && (
            <div className="lg:col-span-6">
              <h2 className="sr-only">{t.photosLabel}</h2>
              <ul className="grid h-[320px] grid-cols-2 grid-rows-2 gap-3 sm:h-[420px] lg:h-[500px]">
                {heroTiles.map((c, i) => (
                  <li key={c.slug} className={cn(i === 0 && "row-span-2")}>
                    <Link
                      href={`/${locale}/products/${c.slug}`}
                      className="group relative block size-full overflow-hidden rounded-xl bg-muted"
                    >
                      <Image
                        src={covers.get(c.slug)!}
                        alt=""
                        fill
                        preload={i === 0}
                        sizes="(min-width: 1024px) 300px, 50vw"
                        className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-4 pt-12 text-white">
                        <span className="block font-semibold leading-snug">{c.name}</span>
                        <span className="text-sm text-white/90">{count(c.productCount)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Credentials strip: registration facts without numbers; the details are on the About page. */}
        <div className="border-t border-border bg-background">
          <div className={cn(container, "flex flex-col gap-6 py-6 lg:flex-row lg:items-center lg:justify-between")}>
            <ul className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {t.credentials.map((c, i) => {
                const Icon = credentialIcons[i];
                return (
                  <li key={c.title} className="flex items-start gap-3">
                    <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />
                    <span className="text-sm">
                      <span className="block font-semibold">{c.title}</span>
                      <span className="block text-muted-foreground">{c.text}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <Link href={`/${locale}/about`} className={cn(textLink, "text-sm")}>
              {t.registrationDetails}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Categories ─────────────────────────────────────── */}
      <section className={cn(container, "py-16 md:py-24")}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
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
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
            {categories.map((c) => {
              const cover = covers.get(c.slug);
              return (
                <li key={c.slug}>
                  <Link
                    href={`/${locale}/products/${c.slug}`}
                    className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card transition-[border-color,box-shadow] duration-200 hover:border-primary/50 hover:shadow-[0_14px_34px_-18px_rgb(15_23_42/0.3)]"
                  >
                    <span className="relative block aspect-[4/3] overflow-hidden bg-muted">
                      {cover ? (
                        <Image
                          src={cover}
                          alt=""
                          fill
                          sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw"
                          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                        />
                      ) : (
                        <span className="grid size-full place-items-center text-primary/70">
                          <CategoryIcon name={c.icon} className="size-10" />
                        </span>
                      )}
                    </span>
                    <span className="flex flex-1 items-start gap-3 p-4">
                      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                        <CategoryIcon name={c.icon} className="size-[18px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold leading-snug transition-colors duration-200 group-hover:text-primary">
                          {c.name}
                        </span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">{count(c.productCount)}</span>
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
            <Link href={`/${locale}/quote`} className={cn(primaryButton, "shrink-0")}>
              {t.requestQuote}
            </Link>
          </div>
        )}
      </section>

      {/* ── Import & export ────────────────────────────────── */}
      <section className="bg-primary-hover text-on-primary">
        <div className={cn(container, "grid gap-12 py-16 md:py-20 lg:grid-cols-12 lg:items-center lg:gap-16")}>
          <div className="lg:col-span-6">
            <p className="text-sm font-semibold tracking-wide text-white/85 uppercase">{t.tradeEyebrow}</p>
            <h2 className={cn("mt-3 text-3xl font-semibold text-balance md:text-4xl", headingType)}>{t.tradeTitle}</h2>
            <p className="mt-4 max-w-xl text-lg text-white/85">{t.tradeText}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={`/${locale}/import-export`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-card px-6 font-semibold text-primary-hover transition-colors duration-200 hover:bg-muted"
              >
                {t.tradeCta}
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
              <Link
                href={`/${locale}/quote`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-white/40 px-6 font-semibold transition-colors duration-200 hover:border-white hover:bg-white/10"
              >
                {t.requestQuote}
              </Link>
            </div>
          </div>
          <ul className="divide-y divide-white/15 border-y border-white/15 lg:col-span-6">
            {dict.importExport.services.map((s, i) => {
              const Icon = tradeIcons[i];
              return (
                <li key={s.title} className="flex gap-4 py-5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-md bg-white/10">
                    <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                  </span>
                  <div>
                    <h3 className="font-semibold">{s.title}</h3>
                    <p className="mt-1 text-white/85">{s.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ── Ready to order ─────────────────────────────────── */}
      {featured.length >= 4 && (
        <section className={cn(container, "py-16 md:py-24")}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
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
              <li key={p.id}>
                <ProductCard product={p} locale={locale} dict={dict} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── Ways to buy ────────────────────────────────────── */}
      <section className="border-y border-border bg-card">
        <div className={cn(container, "py-16 md:py-24")}>
          <div className="max-w-2xl">
            <h2 className={cn("text-2xl font-semibold md:text-3xl", headingType)}>{t.waysTitle}</h2>
            <p className="mt-2 text-muted-foreground">{t.waysText}</p>
          </div>
          <ul className="mt-10 grid gap-4 md:grid-cols-3 md:gap-5">
            {t.ways.map((way, i) => {
              const Icon = wayIcons[i];
              return (
                <li key={way.title} className="flex flex-col rounded-lg border border-border bg-background p-6">
                  <span className="grid size-11 place-items-center rounded-md bg-primary text-on-primary">
                    <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                  </span>
                  <h3 className="mt-5 text-lg font-semibold">{way.title}</h3>
                  <p className="mt-1 text-muted-foreground">{way.text}</p>
                  <ol className="mt-5 space-y-3 border-t border-border pt-5 text-sm">
                    {wayPoints[i].map((point, n) => (
                      <li key={point} className="flex items-start gap-3">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full border border-primary/30 text-xs font-semibold text-primary">
                          {formatNumber(n + 1, locale)}
                        </span>
                        <span className="pt-0.5">{point}</span>
                      </li>
                    ))}
                  </ol>
                  <Link href={wayHrefs[i]} className={cn(textLink, "mt-auto pt-6")}>
                    {way.cta}
                    <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ── Why buy from us ────────────────────────────────── */}
      <section className={cn(container, "grid gap-10 py-16 md:py-24 lg:grid-cols-12 lg:gap-12")}>
        <div className="lg:col-span-4">
          <h2 className={cn("text-2xl font-semibold md:text-3xl", headingType)}>{t.whyTitle}</h2>
          <p className="mt-3 text-muted-foreground">{t.whyText}</p>
        </div>
        <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:col-span-8">
          {t.why.map((point, i) => {
            const Icon = whyIcons[i];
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
      </section>

      {/* ── Bulk quote and contact ─────────────────────────── */}
      <section className={cn(container, "pb-8 md:pb-0")}>
        <div className="grid overflow-hidden rounded-xl border border-border bg-card md:grid-cols-5">
          <div className="flex flex-col bg-primary p-6 text-on-primary md:col-span-3 md:p-10">
            <FileText aria-hidden className="size-7" strokeWidth={1.75} />
            <h2 className={cn("mt-5 text-2xl font-semibold md:text-3xl", headingType)}>{t.quoteTitle}</h2>
            <p className="mt-3 max-w-lg text-white/90">{t.quoteText}</p>
            <Link
              href={`/${locale}/quote`}
              className="mt-8 inline-flex h-12 w-fit items-center gap-2 rounded-md bg-card px-6 font-semibold text-primary transition-colors duration-200 hover:bg-muted"
            >
              {t.requestQuote}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>
          </div>
          <div className="flex flex-col p-6 md:col-span-2 md:p-10">
            <MessageCircle aria-hidden className="size-7 text-primary" strokeWidth={1.75} />
            <h2 className="mt-5 text-xl font-semibold">{t.contactTitle}</h2>
            <p className="mt-2 text-muted-foreground">{t.contactText}</p>
            <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
              {dict.footer.address}
            </p>
            <div className="mt-auto flex flex-wrap gap-3 pt-6">
              {whatsapp && (
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={primaryButton}>
                  <MessageCircle aria-hidden className="size-4" strokeWidth={2} />
                  {t.whatsapp}
                </a>
              )}
              <Link href={`/${locale}/contact`} className={outlineButton}>
                {dict.footer.contactPage}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
