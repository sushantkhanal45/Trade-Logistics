"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { locales, type Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

type Tone = "light" | "dark";

/** Each language named in itself, so a visitor finds theirs whichever page they are on. */
const NAMES: Record<Locale, string> = { en: "English", ne: "नेपाली" };

/**
 * Both languages side by side, the current one highlighted: visible at a glance, unlike a
 * lone icon. Switching keeps the page and its query ("/en/products?q=rice" → "/ne/…").
 */
export function LocaleSwitch({ locale, label, tone = "light" }: { locale: Locale; label: string; tone?: Tone }) {
  const pathname = usePathname() ?? `/${locale}`;
  const query = useSearchParams()?.toString();
  const hrefFor = (target: Locale) =>
    pathname.replace(new RegExp(`^/${locale}(?=/|$)`), `/${target}`) + (query ? `?${query}` : "");
  return <Switch locale={locale} label={label} tone={tone} hrefFor={hrefFor} />;
}

/** Static version for the prerendered shell: links to each language's home page. */
export function LocaleSwitchFallback({ locale, label, tone = "light" }: { locale: Locale; label: string; tone?: Tone }) {
  return <Switch locale={locale} label={label} tone={tone} hrefFor={(target) => `/${target}`} />;
}

function Switch({
  locale,
  label,
  tone,
  hrefFor,
}: {
  locale: Locale;
  label: string;
  tone: Tone;
  hrefFor: (target: Locale) => string;
}) {
  const dark = tone === "dark";
  return (
    <nav aria-label={label}>
      <ul
        className={cn(
          "flex items-center rounded-full p-0.5 text-xs font-semibold sm:text-sm",
          dark ? "bg-white/10 ring-1 ring-white/25" : "bg-muted ring-1 ring-border",
        )}
      >
        {locales.map((l) => {
          const current = l === locale;
          const item = cn(
            "flex h-8 min-w-11 items-center justify-center rounded-full px-3 leading-none transition-colors duration-200",
            current
              ? dark
                ? "bg-white text-primary shadow-sm"
                : "bg-card text-foreground shadow-sm ring-1 ring-border"
              : dark
                ? "text-white/80 hover:bg-white/15 hover:text-white"
                : "text-muted-foreground hover:text-foreground",
          );
          return (
            <li key={l}>
              {current ? (
                <span aria-current="true" lang={l} className={item}>
                  {NAMES[l]}
                </span>
              ) : (
                <Link
                  href={hrefFor(l)}
                  hrefLang={l}
                  lang={l}
                  className={cn(
                    item,
                    "focus-visible:outline-2 focus-visible:outline-offset-2",
                    dark ? "focus-visible:outline-white" : "focus-visible:outline-ring",
                  )}
                >
                  {NAMES[l]}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
