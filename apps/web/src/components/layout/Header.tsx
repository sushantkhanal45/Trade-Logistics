import Link from "next/link";
import { Suspense } from "react";
import { MapPin, Phone } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { site } from "@/config/site";
import { getCategories } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { callNumbers, displayNumber, mainCall, type ContactNumber } from "@/lib/contact-numbers";
import { LocaleSwitch, LocaleSwitchFallback } from "./LocaleSwitch";
import { CartButton } from "./CartButton";
import { CategoryMenu } from "./CategoryMenu";
import { Logo } from "./Logo";
import { SearchBar } from "./SearchBar";
import { HeaderShell } from "./HeaderShell";
import { MobileSearch } from "./MobileSearch";
import { DesktopNav, DesktopNavLinks, MobileMenu, MobileMenuPanel } from "./SiteNav";

/**
 * Three rows, after the Framo Megastore layout: a slim info bar, the logo with search and cart,
 * and (on desktop) the category menu with the page links. Only the last two stick, and while
 * the page is scrolled they slim down (see HeaderShell). Phones search from a button in the logo row.
 */
export async function Header({ locale, dict, numbers }: { locale: Locale; dict: Dictionary; numbers: ContactNumber[] }) {
  const categories = await getCategories(locale);
  const products = { href: `/${locale}/products`, label: dict.nav.products };
  const importExport = { href: `/${locale}/import-export`, label: dict.nav.importExport };
  const about = { href: `/${locale}/about`, label: dict.nav.about };
  const contact = { href: `/${locale}/contact`, label: dict.nav.contact };
  const quote = { href: `/${locale}/contact?topic=buying`, label: dict.nav.quote };

  // Delivery & Pickup is in the footer and explained on the cart and checkout pages.
  const links = [products, importExport, about, contact];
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
  // Computers show every number that takes calls, tablets only the main one, phones none
  // (they call from the floating chat button or the footer).
  const otherPhones = callNumbers(numbers).filter((n) => n !== phone);

  return (
    <>
      {/* Solid background on purpose: a backdrop-filter would trap the menu's fixed overlay inside the header.
          Spacer = info bar 2.5rem + logo row 4rem (4.5rem on desktop) + desktop nav row 3.5rem, plus borders. */}
      <HeaderShell
        spacerClassName="h-[calc(6.5rem+1px)] lg:h-[calc(10.5rem+2px)] print:hidden"
        className="fixed inset-x-0 top-0 z-40 border-b border-border bg-card transition-shadow duration-200 data-[compact=true]:shadow-sm print:hidden"
      >
        {/* ── Info bar: folds away once the page is scrolled ── */}
        <div className="grid grid-rows-[1fr] bg-primary-hover text-[13px] text-white/85 transition-[grid-template-rows] duration-200 motion-reduce:transition-none group-data-[compact=true]/header:grid-rows-[0fr]">
          <div className="min-h-0 overflow-hidden group-data-[compact=true]/header:invisible">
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
                {otherPhones.map((n) => (
                  <a
                    key={n}
                    href={`tel:+${n}`}
                    className="hidden h-10 items-center px-2 tabular-nums transition-colors duration-200 before:mr-3 before:h-3.5 before:w-px before:bg-white/25 hover:text-white lg:flex"
                  >
                    {displayNumber(n)}
                  </a>
                ))}
                {/* Phones and tablets: the logo row has no room, so the language switch stays up here. */}
                <div className="lg:hidden">
                  {/* Reads the URL, so it needs a boundary; the fallback links to the other language's home. */}
                  <Suspense fallback={<LocaleSwitchFallback locale={locale} label={dict.nav.switchLanguage} tone="dark" />}>
                    <LocaleSwitch locale={locale} label={dict.nav.switchLanguage} tone="dark" />
                  </Suspense>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Logo, search, cart ─────────────────────────────── */}
        <div className="shell flex h-16 items-center gap-2 transition-[height] duration-200 motion-reduce:transition-none sm:gap-3 lg:h-[72px] lg:gap-6 lg:group-data-[compact=true]/header:h-14 xl:gap-10">
          <Link href={`/${locale}`} aria-label={site.name[locale]} className="flex min-h-11 shrink-0 items-center rounded-md">
            <Logo name={site.name[locale]} />
          </Link>

          <SearchBar locale={locale} suggest={dict.products.suggest} action={`/${locale}/products`} id="site-search" labels={search} className="hidden max-w-3xl flex-1 md:flex" />

          <div className="ml-auto flex items-center gap-1 md:ml-0 md:gap-1.5">
            <div className="md:hidden">
              <MobileSearch inputId="site-search-mobile" labels={{ open: dict.nav.openSearch, close: dict.nav.closeSearch }}>
                <SearchBar locale={locale} suggest={dict.products.suggest} action={`/${locale}/products`} id="site-search-mobile" labels={search} />
              </MobileSearch>
            </div>
            <div className="hidden lg:block">
              <Suspense fallback={<LocaleSwitchFallback locale={locale} label={dict.nav.switchLanguage} size="md" />}>
                <LocaleSwitch locale={locale} label={dict.nav.switchLanguage} size="md" />
              </Suspense>
            </div>
            <CartButton href={`/${locale}/cart`} label={dict.nav.cart} itemLabels={{ one: dict.nav.cartItemOne, many: dict.nav.cartItemMany }} />
            <div className="lg:hidden">
              <Suspense fallback={<MobileMenuPanel {...menu} />}>
                <MobileMenu {...menu} />
              </Suspense>
            </div>
          </div>
        </div>

        {/* ── Category menu and page links (desktop): slides away while scrolling down ── */}
        <div className="hidden grid-rows-[1fr] transition-[grid-template-rows] duration-200 motion-reduce:transition-none lg:grid group-data-[nav-hidden=true]/header:grid-rows-[0fr]">
          <div className="min-h-0 border-t border-border group-data-[clip=true]/header:overflow-hidden group-data-[nav-hidden=true]/header:invisible">
            <div className="shell flex h-14 items-center justify-center gap-3 xl:gap-6">
              {categories.length > 0 && (
                <CategoryMenu label={dict.nav.allCategories} categories={menuCategories} viewAll={{ href: products.href, label: dict.home.viewAll }} />
              )}
              <nav aria-label={dict.nav.menu}>
                {/* The current-page mark reads the URL; the fallback is the same links without it. */}
                <Suspense fallback={<DesktopNavLinks links={links} />}>
                  <DesktopNav links={links} />
                </Suspense>
              </nav>
            </div>
          </div>
        </div>
      </HeaderShell>
    </>
  );
}
