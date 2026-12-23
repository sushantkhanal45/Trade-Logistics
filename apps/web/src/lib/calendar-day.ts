import type { Locale } from "@/i18n/config";

// Calendar days ("2027-01-05") as typed into a date field, with no time of day.
// Stored in MongoDB as midnight UTC of that day and always formatted in UTC, so the
// date reads the same for the buyer, the admin, emails and the sheet, whatever the
// server's or reader's time zone.

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Midnight UTC of the day, or null if the text is not a real date ("2027-02-30"). */
export function parseDay(day: string): Date | null {
  const m = DAY_RE.exec(day);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return date;
}

const toDay = (date: Date) => date.toISOString().slice(0, 10);

/** Today's date in Nepal, e.g. "2026-12-23". */
export function nepalToday(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(now);
}

export function addDays(day: string, days: number): string {
  const date = parseDay(day);
  if (!date) throw new Error(`Not a date: ${day}`);
  return toDay(new Date(date.getTime() + days * DAY_MS));
}

/** How far ahead a buyer may ask for delivery or pickup. */
export const PREFERRED_DATE_MAX_DAYS = 365;

/** The range a preferred date may take, as the date field's min and max. */
export function preferredDateRange(now: Date = new Date()): { min: string; max: string } {
  const min = nepalToday(now);
  return { min, max: addDays(min, PREFERRED_DATE_MAX_DAYS) };
}

/** A real date from today in Nepal up to a year ahead. YYYY-MM-DD strings compare in date order. */
export function isPreferredDateAllowed(day: string, now: Date = new Date()): boolean {
  if (!parseDay(day)) return false;
  const { min, max } = preferredDateRange(now);
  return day >= min && day <= max;
}

/** "5 Jan 2027" in English. Nepali uses ne-NP like the order's "placed on" date. */
export function formatDay(date: Date, locale: Locale | "en" = "en"): string {
  return new Intl.DateTimeFormat(locale === "ne" ? "ne-NP" : "en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}
