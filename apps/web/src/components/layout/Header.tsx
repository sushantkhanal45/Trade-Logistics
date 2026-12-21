import Link from "next/link";
import { Suspense } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { site } from "@/config/site";
import { LocaleSwitch, LocaleSwitchFallback } from "./LocaleSwitch";
import { CartButton } from "./CartButton";

export function Header({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const links = [
    { href: `/${locale}/products`, label: dict.nav.products },
    { href: `/${locale}/import-export`, label: dict.nav.importExport },
    { href: `/${locale}/quote`, label: dict.nav.quote },
    { href: `/${locale}/about`, label: dict.nav.about },
    { href: `/${locale}/contact`, label: dict.nav.contact },
  ];

  return (
    <header className="sticky top-0 z-40 print:hidden border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-4 md:px-6">
        <Link href={`/${locale}`} className="flex min-h-11 min-w-11 items-center gap-2 font-semibold tracking-tight">
          <span
            aria-hidden
            className="grid size-8 place-items-center rounded-md bg-primary text-sm font-bold text-on-primary"
          >
            P
          </span>
          <span className="hidden text-[15px] leading-tight sm:block">{site.name[locale]}</span>
        </Link>

        <nav aria-label="Main" className="ml-auto hidden md:block">
          <ul className="flex items-center gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="rounded-md px-3 py-2 text-[15px] text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          {/* Reads the URL, so it needs a boundary; the fallback links to the other language's home. */}
          <Suspense fallback={<LocaleSwitchFallback locale={locale} label={dict.nav.switchLanguage} />}>
            <LocaleSwitch locale={locale} label={dict.nav.switchLanguage} />
          </Suspense>
          <CartButton href={`/${locale}/cart`} label={dict.nav.cart} />
        </div>
      </div>

      {/* Mobile nav: a swipeable strip keeps every link one tap away. The scrollbar
          is hidden (it showed as a desktop bar on Windows); the right edge fades
          out instead, so a cut-off link reads as "more this way". */}
      <nav aria-label="Main mobile" className="border-t border-border md:hidden">
        <ul className="mx-auto flex max-w-[1200px] gap-1 overflow-x-auto px-2 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {links.map((l) => (
            <li key={l.href} className="shrink-0 last:pr-6">
              <Link
                href={l.href}
                className="flex min-h-11 items-center rounded-md px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
