import { HOME_COUNTRY, isCountryCode } from "@/lib/countries";
import { PAYMENT_METHODS } from "@/models/orders";

// Order list filters (FR-16, FR-19): country, date placed and payment method.
// Pure, so the rules are unit-tested; the query runs in lib/admin/orders.ts.

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** "ABROAD" = every country except Nepal; otherwise an ISO code such as "NP" or "IN". */
export type OrderFilters = {
  country?: string;
  /** Inclusive calendar days in Nepal time, as YYYY-MM-DD. */
  from?: string;
  to?: string;
  method?: PaymentMethod;
};

export const ABROAD = "ABROAD";

/** Nepal has no daylight saving, so its offset is fixed. */
const NEPAL_OFFSET_MS = (5 * 60 + 45) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Midnight at the start of a Nepal calendar day, as an instant; null if not a real date. */
export function nepalDayStart(day: string): Date | null {
  const m = DAY_RE.exec(day);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const utc = Date.UTC(y, mo - 1, d);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return new Date(utc - NEPAL_OFFSET_MS);
}

const isMethod = (v: string): v is PaymentMethod => (PAYMENT_METHODS as readonly string[]).includes(v);

/** Reads the filters from the page's search params; anything invalid is dropped, not guessed. */
export function parseOrderFilters(pick: (key: string) => string | undefined): OrderFilters {
  const filters: OrderFilters = {};
  const country = pick("country")?.trim().toUpperCase();
  if (country && (country === ABROAD || isCountryCode(country))) filters.country = country;

  let from = pick("from")?.trim();
  let to = pick("to")?.trim();
  if (from && !nepalDayStart(from)) from = undefined;
  if (to && !nepalDayStart(to)) to = undefined;
  // Swapped dates are an obvious slip; read them the right way round.
  if (from && to && from > to) [from, to] = [to, from];
  if (from) filters.from = from;
  if (to) filters.to = to;

  const method = pick("method")?.trim().toUpperCase();
  if (method && isMethod(method)) filters.method = method;
  return filters;
}

export const hasFilters = (f: OrderFilters) => !!(f.country || f.from || f.to || f.method);

/** The MongoDB match for the filters. */
export function orderFilterQuery(f: OrderFilters): Record<string, unknown> {
  const query: Record<string, unknown> = {};
  if (f.country === ABROAD) query.country = { $ne: HOME_COUNTRY };
  else if (f.country) query.country = f.country;

  const created: Record<string, Date> = {};
  const from = f.from ? nepalDayStart(f.from) : null;
  const to = f.to ? nepalDayStart(f.to) : null;
  if (from) created.$gte = from;
  // "To 5 Dec" includes the whole of 5 December.
  if (to) created.$lt = new Date(to.getTime() + DAY_MS);
  if (from || to) query.createdAt = created;

  if (f.method) query.paymentMethod = f.method;
  return query;
}

/** The filters as URL params, for links that must keep them. */
export function filterParams(f: OrderFilters): Record<string, string> {
  const out: Record<string, string> = {};
  if (f.country) out.country = f.country;
  if (f.from) out.from = f.from;
  if (f.to) out.to = f.to;
  if (f.method) out.method = f.method;
  return out;
}
