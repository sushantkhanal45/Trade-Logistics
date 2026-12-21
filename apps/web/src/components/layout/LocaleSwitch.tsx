"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Languages } from "lucide-react";
import { localeLabels, locales, type Locale } from "@/i18n/config";

/** Switches between /en/... and /ne/... keeping the rest of the path. */
export function LocaleSwitch({ locale, label }: { locale: Locale; label: string }) {
  const pathname = usePathname() ?? `/${locale}`;
  const other = otherLocale(locale);
  const href = pathname.replace(new RegExp(`^/${locale}(?=/|$)`), `/${other}`);
  return <SwitchLink href={href} other={other} label={label} />;
}

/** Static version for the prerendered shell: links to the other language's home page. */
export function LocaleSwitchFallback({ locale, label }: { locale: Locale; label: string }) {
  const other = otherLocale(locale);
  return <SwitchLink href={`/${other}`} other={other} label={label} />;
}

const otherLocale = (locale: Locale) => locales.find((l) => l !== locale) ?? locale;

function SwitchLink({ href, other, label }: { href: string; other: Locale; label: string }) {
  return (
    <Link
      href={href}
      hrefLang={other}
      aria-label={label}
      className="flex h-11 items-center gap-1.5 rounded-md px-3 text-sm text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground"
    >
      <Languages aria-hidden className="size-4" strokeWidth={1.5} />
      <span>{localeLabels[other]}</span>
    </Link>
  );
}
