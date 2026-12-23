import Link from "next/link";
import { Suspense } from "react";
import { MapPin, Phone, ShieldCheck } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { site } from "@/config/site";
import { getCategories } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { displayNumber, mainCall, type ContactNumber } from "@/lib/contact-numbers";
import { LocaleSwitch, LocaleSwitchFallback } from "./LocaleSwitch";
import { CartButton } from "./CartButton";
import { CategoryMenu } from "./CategoryMenu";
import { Logo } from "./Logo";
import { SearchBar } from "./SearchBar";
import { DesktopNav, DesktopNavLinks, MobileMenu, MobileMenuPanel } from "./SiteNav";

/**
 * Three rows, after the Framo Megastore layout: a slim info bar, the logo with search and cart,
 * and (on desktop) the category menu with the page links. Only the last two stick on scroll.
 */
export async function Header({ locale, dict, numbers }: { locale: Locale; dict: Dictionary; numbers: ContactNumber[] }) {
  const categories = await getCategories(locale);
  const products = { href: `/${locale}/products`, label: dict.nav.products };
  const importExport = { href: `/${locale}/import-export`, label: dict.nav.importExport };
  const delivery = { href: `/${locale}/delivery`, label: dict.nav.delivery };
  const about = { href: `/${locale}/about`, label: dict.nav.about };
  const contact = { href: `/${locale}/contact`, label: dict.nav.contact };
  const quote = { href: `/${locale}/contact?topic=buying`, label: dict.nav.quote };

  const links = [products, importExport, delivery, about, contact];
  const count = (n: number) =>
    (n === 1 ? dict.products.productOne : dict.products.productMany).replace("{n}", formatNumber(n, locale));
  const menuCategories = categories.map((c) => ({
    href: `/${locale}/products/${c.slug}`,
    name: c.name,
    icon: c.icon,
    count: count(c.productCount),
  }));
  const menu = {
    links,
    quote,
    categories: menuCategories,
    labels: { menu: dict.nav.menu, close: dict.nav.closeMenu, categories: dict.nav.allCategories },
  };
  const search = {
    label: dict.products.searchLabel,
    placeholder: dict.products.searchPlaceholder,
    button: dict.products.search,
  };
  const phone = mainCall(numbers);

  return (
    <>
      {/* ── Info bar ───────────────────────────────────────── */}
      <div className="bg-primary-hover text-[13px] text-white/85 print:hidden">
        <div className="shell flex h-10 items-center justify-between gap-4">
          <p className="flex min-w-0 items-center gap-2">
            <MapPin aria-hidden className="size-3.5 shrink-0 text-olive-light" strokeWidth={2} />
            <span className="truncate">
              {dict.home.eyebrow}
              <span className="hidden sm:inline">
                <span aria-hidden className="px-2 text-white/40">
                  ·
                </span>
                {dict.home.heroTag}
              </span>
            </span>
          </p>
          <div className="flex shrink-0 items-center gap-1">
            {phone && (
              <a
                href={`tel:+${phone}`}
                className="hidden h-10 items-center gap-1.5 px-2 tabular-nums transition-colors duration-200 hover:text-white md:flex"
              >
                <Phone aria-hidden className="size-3.5" strokeWidth={2} />
                {displayNumber(phone)}
              </a>
            )}
            {/* Reads the URL, so it needs a boundary; the fallback links to the other language's home. */}
            <Suspense fallback={<LocaleSwitchFallback locale={locale} label={dict.nav.switchLanguage} tone="dark" />}>
              <LocaleSwitch locale={locale} label={dict.nav.switchLanguage} tone="dark" />
            </Suspense>
          </div>
        </div>
      </div>

      {/* Solid background on purpose: a backdrop-filter would trap the menu's fixed overlay inside the header. */}
      <header className="sticky top-0 z-40 border-b border-border bg-card print:hidden">
        {/* ── Logo, search, cart ─────────────────────────────── */}
        <div className="shell flex h-16 items-center gap-3 lg:h-[72px] lg:gap-6 xl:gap-10">
          <Link href={`/${locale}`} aria-label={site.name[locale]} className="flex min-h-11 shrink-0 items-center rounded-md">
            <Logo name={site.name[locale]} />
          </Link>

          <SearchBar locale={locale} suggest={dict.products.suggest} action={`/${locale}/products`} id="site-search" labels={search} className="hidden max-w-3xl flex-1 md:flex" />

          <div className="ml-auto flex items-center gap-1.5 md:ml-0">
            <Link
              href={quote.href}
              className="btn btn-outline hidden text-sm xl:inline-flex"
            >
              {quote.label}
            </Link>
            <CartButton href={`/${locale}/cart`} label={dict.nav.cart} />
            <div className="lg:hidden">
              <Suspense fallback={<MobileMenuPanel {...menu} />}>
                <MobileMenu {...menu} />
              </Suspense>
            </div>
          </div>
        </div>

        {/* ── Category menu and page links (desktop) ─────────── */}
        <div className="hidden border-t border-border lg:block">
          <div className="shell flex h-14 items-center gap-3 xl:gap-6">
            {categories.length > 0 && (
              <CategoryMenu label={dict.nav.allCategories} categories={menuCategories} viewAll={{ href: products.href, label: dict.home.viewAll }} />
            )}
            <nav aria-label={dict.nav.menu}>
              {/* The current-page mark reads the URL; the fallback is the same links without it. */}
              <Suspense fallback={<DesktopNavLinks links={links} />}>
                <DesktopNav links={links} />
              </Suspense>
            </nav>
            <p className="ml-auto hidden items-center gap-2 text-sm font-medium whitespace-nowrap text-muted-foreground xl:flex">
              <ShieldCheck aria-hidden className="size-4 text-primary" strokeWidth={2} />
              {dict.nav.payNote}
            </p>
          </div>
        </div>
      </header>

      {/* Phone and tablet: search under the header, scrolling away with the page. */}
      <div className="shell border-b border-border bg-card pb-3 md:hidden print:hidden">
        <SearchBar locale={locale} suggest={dict.products.suggest} action={`/${locale}/products`} id="site-search-mobile" labels={search} />
      </div>
    </>
  );
}
