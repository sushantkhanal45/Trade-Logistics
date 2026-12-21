import { z } from "zod";

/**
 * Nepal mobile numbers: 10 digits starting 96/97/98, optionally prefixed with +977 or 977.
 * Normalised to the bare 10-digit form so lookups (e.g. order status) match.
 */
export const nepalMobile = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+?977)/, ""))
  .pipe(z.string().regex(/^9[678]\d{8}$/, "mobile"));

export const optionalEmail = z
  .string()
  .trim()
  .max(120)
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
