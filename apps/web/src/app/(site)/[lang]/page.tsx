import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  ChevronRight,
  FileText,
  Globe2,
  Layers,
  MapPin,
  MessageCircle,
  QrCode,
  ShieldCheck,
  ShoppingCart,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { getCategories } from "@/lib/catalog";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { pageMetadata } from "@/lib/seo";
import { formatNumber } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";

const wayIcons: LucideIcon[] = [ShoppingCart, FileText, Globe2];
const credentialIcons: LucideIcon[] = [BadgeCheck, ShieldCheck, Globe2, Wallet];
const whyIcons: LucideIcon[] = [Layers, FileText, UserRound, MapPin];
const stepIcons: LucideIcon[] = [ShoppingCart, QrCode, MessageCircle];

const container = "mx-auto max-w-[1200px] px-4 md:px-6";
const primaryButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-md bg-primary px-6 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover";
const outlineButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-md border border-border bg-card px-6 font-semibold transition-colors duration-200 hover:border-primary hover:text-primary";

export async function generateMetadata() {
  return pageMetadata({ path: "" });
}

export default async function HomePage() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.home;
  // Managed in the admin; cached with the catalogue and refreshed when it changes.
  const categories = await getCategories(locale);

  const whatsapp = whatsappLink(dict.whatsapp.greeting);
  const wayHrefs = [`/${locale}/products`, `/${locale}/quote`, `/${locale}/import-export`];
  // Latin headings are set tight; Devanagari needs room for vowel signs above and below.
  const headingType = locale === "ne" ? "leading-[1.35]" : "leading-tight tracking-tight";

  return (
    <>
      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="border-b border-border bg-card">
        <div className={cn(container, "grid gap-10 py-14 md:py-20 lg:grid-cols-12 lg:items-center lg:gap-12 lg:py-24")}>
          <div className="animate-rise lg:col-span-7">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
              <MapPin aria-hidden className="size-4" strokeWidth={1.75} />
              {t.eyebrow}
            </p>
            <h1 className={cn("mt-5 max-w-2xl text-4xl font-bold md:text-5xl", headingType)}>{t.heroTitle}</h1>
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
            {/* PRD: WhatsApp is the hero's second call to action, once the number is set. */}
            {whatsapp && (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex min-h-11 items-center gap-2 font-medium text-primary hover:underline"
              >
                <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
                {t.whatsapp}
              </a>
            )}
          </div>

          {/* Ways to order */}
          <div className="lg:col-span-5">
            <div className="rounded-lg border border-border bg-background p-2">
              <h2 className="px-4 pb-2 pt-3 text-sm font-semibold text-muted-foreground">{t.waysTitle}</h2>
              <ul className="space-y-2">
                {t.ways.map((way, i) => {
                  const Icon = wayIcons[i];
                  return (
                    <li key={way.title}>
                      <Link
                        href={wayHrefs[i]}
                        className="group flex items-center gap-4 rounded-md border border-border bg-card p-4 transition-colors duration-200 hover:border-primary"
                      >
                        <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                          <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{way.title}</span>
                          <span className="block text-sm text-muted-foreground">{way.text}</span>
                        </span>
                        <ChevronRight
                          aria-hidden
                          className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
                          strokeWidth={1.75}
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>

        {/* Credentials strip: registration facts without numbers; the details are on the About page. */}
        <div className="border-t border-border">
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
            <Link
              href={`/${locale}/about`}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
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
            <Link
              href={`/${locale}/products`}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 font-semibold text-primary hover:underline"
            >
              {t.viewAll}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>
          )}
        </div>

        {categories.length > 0 ? (
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/${locale}/products/${c.slug}`}
                  className="group flex h-full flex-col gap-4 rounded-lg border border-border bg-card p-5 transition-colors duration-200 hover:border-primary"
                >
                  <span className="grid size-12 place-items-center rounded-md bg-primary/10 text-primary">
                    <CategoryIcon name={c.icon} className="size-6" />
                  </span>
                  <span className="font-semibold leading-snug">{c.name}</span>
                  <span className="mt-auto flex items-center justify-between gap-2 text-sm text-muted-foreground">
                    {(c.productCount === 1 ? t.productOne : t.productMany).replace("{n}", formatNumber(c.productCount, locale))}
                    <ArrowRight
                      aria-hidden
                      className="size-4 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary"
                      strokeWidth={1.75}
                    />
                  </span>
                </Link>
              </li>
            ))}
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

      {/* ── Why buy from us ────────────────────────────────── */}
      <section className="border-y border-border bg-card">
        <div className={cn(container, "grid gap-10 py-16 md:py-24 lg:grid-cols-12 lg:gap-12")}>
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
        </div>
      </section>

      {/* ── How ordering works ─────────────────────────────── */}
      <section className={cn(container, "py-16 md:py-24")}>
        <h2 className={cn("text-2xl font-semibold md:text-3xl", headingType)}>{t.howTitle}</h2>
        <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-6">
          {t.steps.map((step, i) => {
            const Icon = stepIcons[i];
            return (
              <li key={step.title} className="relative flex gap-4 md:flex-col">
                {/* Connector between steps on wide screens. */}
                {i < t.steps.length - 1 && (
                  <span aria-hidden className="absolute left-14 right-0 top-[22px] hidden h-px bg-border md:block" />
                )}
                <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-primary text-on-primary">
                  <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                </span>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    {formatNumber(i + 1, locale)} / {formatNumber(t.steps.length, locale)}
                  </p>
                  <h3 className="mt-0.5 font-semibold">{step.title}</h3>
                  <p className="mt-1 text-muted-foreground">{step.text}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* ── Bulk quote and contact ─────────────────────────── */}
      <section className={cn(container, "grid gap-4 pb-8 md:grid-cols-2 md:pb-0")}>
        <div className="flex flex-col rounded-lg bg-primary p-6 text-on-primary md:p-8">
          <FileText aria-hidden className="size-6" strokeWidth={1.75} />
          <h2 className="mt-4 text-xl font-semibold">{t.quoteTitle}</h2>
          <p className="mt-2 text-white/90">{t.quoteText}</p>
          <Link
            href={`/${locale}/quote`}
            className="mt-6 inline-flex h-12 w-fit items-center gap-2 rounded-md bg-card px-6 font-semibold text-primary transition-colors duration-200 hover:bg-muted"
          >
            {t.requestQuote}
            <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
          </Link>
        </div>
        <div className="flex flex-col rounded-lg border border-border bg-card p-6 md:p-8">
          <MessageCircle aria-hidden className="size-6 text-primary" strokeWidth={1.75} />
          <h2 className="mt-4 text-xl font-semibold">{t.contactTitle}</h2>
          <p className="mt-2 text-muted-foreground">{t.contactText}</p>
          <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
            <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
            {dict.footer.address}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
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
      </section>
    </>
  );
}
