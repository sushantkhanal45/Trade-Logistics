import type { Locale } from "@/i18n/config";

const DEVANAGARI_DIGITS = "०१२३४५६७८९";

/**
 * Numbers for the site locale. Nepali is formatted as en-IN (same lakh grouping: 1,23,456)
 * and the digits swapped for Devanagari by hand. Intl's ne-NP can't be trusted here:
 * Node gives Devanagari digits, Chrome gives Latin ones, so server and browser would disagree.
 */
function localise(formatted: string, locale: Locale): string {
  return locale === "ne" ? formatted.replace(/\d/g, (d) => DEVANAGARI_DIGITS[Number(d)]) : formatted;
}

/** NPR amounts: "NPR 3,200" in English, "रु. ३,२००" in Nepali (Intl's "नेरू" is not what people write). */
export function formatNpr(amount: number, locale: Locale): string {
  if (locale === "ne") {
    return `रु. ${localise(new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amount), locale)}`;
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "NPR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(value: number, locale: Locale): string {
  return localise(new Intl.NumberFormat("en-IN").format(value), locale);
}

/**
 * A quantity with its unit: "5 kg", "3 metre", but "2 × 25 kg bag" when the unit is itself a
 * pack size (starts with a number, Latin or Devanagari: "२५ केजी बोरा"), where "2 25 kg bag"
 * would be unreadable.
 */
export function formatQuantity(quantity: number, unit: string, locale: Locale): string {
  const q = formatNumber(quantity, locale);
  return /^[0-9०-९]/.test(unit) ? `${q} × ${unit}` : `${q} ${unit}`;
}

/**
 * Approximate Indian rupees for Indian buyers (FR-19). The NPR–INR rate is pegged;
 * the rate lives in site config so the client can confirm or change it.
 */
export function formatInrApprox(nprAmount: number, inrRate: number, locale: Locale): string {
  const inr = Math.round(nprAmount / inrRate);
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(inr);
  return localise(formatted, locale);
}

/** A moment in Nepal time, e.g. "24 Dec 2026, 14:58". Server-rendered: Intl's ne-NP differs between Node and browsers. */
export function formatNepalDateTime(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "ne" ? "ne-NP" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kathmandu",
  }).format(date);
}
