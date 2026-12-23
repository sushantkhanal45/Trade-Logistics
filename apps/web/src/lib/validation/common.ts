import { z } from "zod";

/** Error messages are keys, translated by the form's dictionary. */
export type FieldErrorKey =
  | "required"
  | "tooLong"
  | "mobile"
  | "phone"
  | "email"
  | "quantity"
  | "items"
  | "country"
  | "consent"
  | "date";
export type FieldErrors = Partial<Record<string, FieldErrorKey>>;

/**
 * Honeypot field name: hidden from people, filled by bots. It must mean nothing to a
 * browser: Chrome's address autofill read the old "company_website" as the company field
 * and filled it for real buyers, so their orders were refused.
 */
export const HONEYPOT_FIELD = "pitl_hp_check";

/** First error per field path, e.g. { mobile: "mobile", "items.0.quantity": "quantity" }. */
export function fieldErrors(issues: readonly z.core.$ZodIssue[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) errors[issue.path.join(".")] ??= issue.message as FieldErrorKey;
  return errors;
}

/** Nepali keyboards type Devanagari digits ("९८…"); numbers are stored with Latin ones. */
export const latinDigits = (v: string) => v.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));

/**
 * Nepal mobile numbers: 10 digits starting 96/97/98, optionally prefixed with +977 or 977,
 * in Latin or Nepali digits. Normalised to the bare 10-digit Latin form so lookups match.
 */
export const nepalMobile = z
  .string()
  .trim()
  .transform((v) => latinDigits(v).replace(/[\s-]/g, "").replace(/^(\+?977)/, ""))
  .pipe(z.string().regex(/^9[678]\d{8}$/, "mobile"));

/**
 * Any country's number for partners abroad: a Nepal mobile is normalised as above,
 * anything else must start with + and a country code (E.164, 8–15 digits).
 */
export const internationalPhone = z
  .string()
  .trim()
  .transform((v) => latinDigits(v).replace(/[\s().-]/g, ""))
  .pipe(
    z.union([
      nepalMobile,
      z.string().regex(/^\+[1-9]\d{7,14}$/, "phone"),
    ], { error: "phone" }),
  );

export const optionalEmail = z
  .string()
  .trim()
  .max(120, "tooLong")
  .transform((v) => v.toLowerCase())
  .pipe(z.union([z.literal(""), z.email("email")]))
  .transform((v) => v || undefined);

/** Free text with surrounding whitespace removed; empty becomes undefined. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "tooLong")
    .transform((v) => v || undefined);

export const requiredText = (max: number) =>
  z.string().trim().min(1, "required").max(max, "tooLong");
