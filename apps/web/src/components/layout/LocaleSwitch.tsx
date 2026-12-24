"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { locales, type Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

type Tone = "light" | "dark";
type Size = "sm" | "md";

/**
 * Short codes on screen; each language's own name follows as hidden text and in the
 * tooltip. The spoken name ("NE नेपाली") starts with what is on screen, so a voice-control
 * user can say "click NE" (WCAG 2.5.3, label in name).
 */
const CODES: Record<Locale, string> = { en: "EN", ne: "NE" };
const NAMES: Record<Locale, string> = { en: "English", ne: "नेपाली" };

/**
 * Both languages side by side (EN / NE), the current one highlighted: visible at a glance,
 * unlike a lone icon. Switching keeps the page and its query ("/en/products?q=rice" → "/ne/…").
 */
export function LocaleSwitch({ locale, label, tone = "light", size = "sm" }: { locale: Locale; label: string; tone?: Tone; size?: Size }) {
  const pathname = usePathname() ?? `/${locale}`;
  const query = useSearchParams()?.toString();
  const hrefFor = (target: Locale) =>
    pathname.replace(new RegExp(`^/${locale}(?=/|$)`), `/${target}`) + (query ? `?${query}` : "");
  return <Switch locale={locale} label={label} tone={tone} size={size} hrefFor={hrefFor} />;
}

/** Static version for the prerendered shell: links to each language's home page. */
export function LocaleSwitchFallback({ locale, label, tone = "light", size = "sm" }: { locale: Locale; label: string; tone?: Tone; size?: Size }) {
  return <Switch locale={locale} label={label} tone={tone} size={size} hrefFor={(target) => `/${target}`} />;
}

function Switch({
  locale,
  label,
  tone,
  size,
  hrefFor,
}: {
  locale: Locale;
  label: string;
  tone: Tone;
  size: Size;
  hrefFor: (target: Locale) => string;
}) {
  const dark = tone === "dark";
  return (
    <nav aria-label={label}>
      <ul
        className={cn(
          "flex items-center rounded-full font-semibold", size === "md" ? "p-1 text-sm" : "p-0.5 text-[11px] sm:text-sm",
          dark ? "bg-white/10 ring-1 ring-white/25" : "bg-muted ring-1 ring-border",
        )}
      >
        {locales.map((l) => {
          const current = l === locale;
          const item = cn(
            "flex items-center justify-center rounded-full leading-none transition-colors duration-200",
            // Smaller on phones, where it sits in the slim top bar.
            size === "md" ? "h-9 min-w-11 px-3" : "h-6 min-w-8 px-2 sm:h-8 sm:min-w-11 sm:px-3",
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
                <span aria-current="true" lang={l} title={NAMES[l]} className={item}>
                  {CODES[l]}
                  <span className="sr-only"> {NAMES[l]}</span>
                </span>
              ) : (
                <Link
                  href={hrefFor(l)}
                  // Same page in the other language: stay at the same spot instead of jumping to the top.
                  scroll={false}
                  hrefLang={l}
                  lang={l}
                  title={NAMES[l]}
                  className={cn(
                    item,
                    "focus-visible:outline-2 focus-visible:outline-offset-2",
                    dark ? "focus-visible:outline-white" : "focus-visible:outline-ring",
                  )}
                >
                  {CODES[l]}
                  <span className="sr-only"> {NAMES[l]}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
