"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Languages } from "lucide-react";
import { localeLabels, locales, type Locale } from "@/i18n/config";

/** Switches between /en/... and /ne/... keeping the rest of the path. */
type Tone = "light" | "dark";

export function LocaleSwitch({ locale, label, tone = "light" }: { locale: Locale; label: string; tone?: Tone }) {
  const pathname = usePathname() ?? `/${locale}`;
  const other = otherLocale(locale);
  const href = pathname.replace(new RegExp(`^/${locale}(?=/|$)`), `/${other}`);
  return <SwitchLink href={href} other={other} label={label} tone={tone} />;
}

/** Static version for the prerendered shell: links to the other language's home page. */
export function LocaleSwitchFallback({ locale, label, tone = "light" }: { locale: Locale; label: string; tone?: Tone }) {
  const other = otherLocale(locale);
  return <SwitchLink href={`/${other}`} other={other} label={label} tone={tone} />;
}

const otherLocale = (locale: Locale) => locales.find((l) => l !== locale) ?? locale;

function SwitchLink({ href, other, label, tone }: { href: string; other: Locale; label: string; tone: Tone }) {
  return (
    <Link
      href={href}
      hrefLang={other}
      aria-label={label}
      className={
        tone === "dark"
          ? "flex h-10 items-center gap-1.5 rounded-md px-2 transition-colors duration-200 hover:text-white"
          : "flex h-11 items-center gap-1.5 rounded-md px-3 text-sm text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground"
      }
    >
      <Languages aria-hidden className="size-4" strokeWidth={1.5} />
      <span>{localeLabels[other]}</span>
    </Link>
  );
}
