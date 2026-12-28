import { z } from "zod";
import { PRODUCT_STATUSES } from "@/models/enums";
import { DEMO_PHOTO_URL, MAX_PRODUCT_PHOTOS, PRODUCT_PHOTO_ID } from "@/lib/product-photos";

// Admin is English-only, so messages are shown as written.

const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`);
const required = (max: number, label: string) => text(max).min(1, `${label} is required.`);
const optional = (max: number) => text(max).transform((v) => v || null);

/** Empty input means "not set"; otherwise a non-negative number with at most 2 or 3 decimals. */
const optionalAmount = (decimals: number, message: string) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/,/g, ""))
    .refine((v) => v === "" || new RegExp(`^\\d{1,9}(\\.\\d{1,${decimals}})?$`).test(v), message)
    .transform((v) => (v === "" ? null : Number(v)));

const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on");

const photo = z.object({
  publicId: z
    .string()
    .refine(
      (v) => PRODUCT_PHOTO_ID.test(v) || DEMO_PHOTO_URL.test(v),
      "A photo in the list was not uploaded through this form. Remove it and upload it again.",
    ),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

/** The photo list arrives as JSON in one hidden field, in display order. */
const photos = z
  .string()
  .default("[]")
  .transform((v, ctx) => {
    try {
      return JSON.parse(v) as unknown;
    } catch {
      ctx.addIssue({ code: "custom", message: "The photo list was damaged. Reload the page and try again." });
      return z.NEVER;
    }
  })
  .pipe(
    z
      .array(photo, "The photo list was damaged. Reload the page and try again.")
      .max(MAX_PRODUCT_PHOTOS, `Keep it to ${MAX_PRODUCT_PHOTOS} photos or fewer.`)
      .refine((list) => new Set(list.map((p) => p.publicId)).size === list.length, "The same photo is listed twice."),
  );

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const productSchema = z.object({
  nameEn: required(120, "English name"),
  nameNe: optional(120),
  slug: required(80, "URL name").regex(SLUG_PATTERN, "Use lowercase letters, numbers and single hyphens."),
  categoryId: z.string("Choose a category.").regex(/^[a-f\d]{24}$/i, "Choose a category."),
  unit: required(40, "Unit"),
  unitNe: optional(40),
  descriptionEn: optional(2000),
  descriptionNe: optional(2000),
  /** NPR, converted to paisa on save. Empty = "Ask for price". */
  price: optionalAmount(2, "Enter an amount like 1250 or 1250.50, or leave empty."),
  minOrderQty: optionalAmount(3, "Enter a quantity like 10 or 2.5, or leave empty.").refine(
    (v) => v === null || v > 0,
    "Minimum order must be more than 0.",
  ),
  /** "real": shown to buyers as the price; "estimate" (the default): shown as an estimated price. */
  realPrice: z
    .enum(["estimate", "real"])
    .catch("estimate")
    .transform((v) => v === "real"),
  inStock: checkbox,
  cartBlocked: checkbox,
  /** FR-19: may be ordered from outside Nepal. */
  availableForExport: checkbox,
  status: z.enum(PRODUCT_STATUSES, "Choose a status."),
  sortOrder: z.coerce.number().int("Whole numbers only.").min(0).max(100_000).catch(0),
  photos,
});

export type ProductInput = z.output<typeof productSchema>;
export type ProductField = keyof ProductInput;

/** "Basmati Rice 25 kg" -> "basmati-rice-25-kg". Nepali-only names give "", so the field stays required. */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}
