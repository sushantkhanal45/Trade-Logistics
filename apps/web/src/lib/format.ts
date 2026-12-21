import type { Locale } from "@/i18n/config";

/** NPR amounts: "NPR 3,200" in English, "रु. ३,२००" in Nepali (Intl's "नेरू" is not what people write). */
export function formatNpr(amount: number, locale: Locale): string {
  if (locale === "ne") {
    return `रु. ${new Intl.NumberFormat("ne-NP", { maximumFractionDigits: 0 }).format(amount)}`;
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "NPR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "ne" ? "ne-NP" : "en-IN").format(value);
}
