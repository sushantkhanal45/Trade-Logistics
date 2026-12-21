export const locales = ["en", "ne"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export const localeLabels: Record<Locale, string> = {
  en: "EN",
  ne: "ने",
};

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}
