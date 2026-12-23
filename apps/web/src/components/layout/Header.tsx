import Link from "next/link";
import { Suspense } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { site } from "@/config/site";
import { LocaleSwitch, LocaleSwitchFallback } from "./LocaleSwitch";
import { CartButton } from "./CartButton";
import { Logo } from "./Logo";
import { DesktopNav, DesktopNavLinks, MobileMenu, MobileMenuPanel } from "./SiteNav";

export function Header({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const products = { href: `/${locale}/products`, label: dict.nav.products };
  const importExport = { href: `/${locale}/import-export`, label: dict.nav.importExport };
  const delivery = { href: `/${locale}/delivery`, label: dict.nav.delivery };
  const about = { href: `/${locale}/about`, label: dict.nav.about };
  const contact = { href: `/${locale}/contact`, label: dict.nav.contact };
  const quote = { href: `/${locale}/contact?topic=buying`, label: dict.nav.quote };

  // Desktop keeps the bar short; Delivery & Pickup stays in the phone menu and the footer.
  const desktopLinks = [products, importExport, about, contact];
  const menuLinks = [products, importExport, delivery, about, contact];
  const menu = { links: menuLinks, quote, labels: { menu: dict.nav.menu, close: dict.nav.closeMenu } };

  return (
    // Solid background on purpose: a backdrop-filter would trap the menu's fixed overlay inside the header.
    <header className="sticky top-0 z-40 border-b border-border bg-card print:hidden">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-4 px-4 md:px-6">
        <Link href={`/${locale}`} aria-label={site.name[locale]} className="flex min-h-11 items-center rounded-md">
          <Logo name={site.name[locale]} />
        </Link>

        <nav aria-label={dict.nav.menu} className="ml-auto hidden lg:block">
          {/* The current-page mark reads the URL; the fallback is the same links without it. */}
          <Suspense fallback={<DesktopNavLinks links={desktopLinks} />}>
            <DesktopNav links={desktopLinks} />
          </Suspense>
        </nav>

        <div className="ml-auto flex items-center gap-0.5 lg:ml-2">
          {/* Reads the URL, so it needs a boundary; the fallback links to the other language's home. */}
          <Suspense fallback={<LocaleSwitchFallback locale={locale} label={dict.nav.switchLanguage} />}>
            <LocaleSwitch locale={locale} label={dict.nav.switchLanguage} />
          </Suspense>
          <CartButton href={`/${locale}/cart`} label={dict.nav.cart} />
          <Link
            href={quote.href}
            className="ml-2 hidden h-11 items-center rounded-md bg-primary px-5 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover lg:inline-flex"
          >
            {quote.label}
          </Link>
          <div className="lg:hidden">
            <Suspense fallback={<MobileMenuPanel {...menu} />}>
              <MobileMenu {...menu} />
            </Suspense>
          </div>
        </div>
      </div>
    </header>
  );
}
