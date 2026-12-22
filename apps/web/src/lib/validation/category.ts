import { z } from "zod";
import { CATEGORY_ICONS } from "@/models/enums";
import { SLUG_PATTERN } from "./product";

// Admin is English-only, so messages are shown as written.

const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on");

export const categorySchema = z.object({
  nameEn: z.string().trim().min(1, "English name is required.").max(80, "Keep it under 80 characters."),
  nameNe: z
    .string()
    .trim()
    .max(80, "Keep it under 80 characters.")
    .transform((v) => v || null),
  slug: z
    .string()
    .trim()
    .min(1, "URL name is required.")
    .max(60, "Keep it under 60 characters.")
    .regex(SLUG_PATTERN, "Use lowercase letters, numbers and single hyphens."),
  icon: z.enum(CATEGORY_ICONS, "Choose an icon."),
  isPublished: checkbox,
  cartBlocked: checkbox,
  sortOrder: z.coerce.number().int("Whole numbers only.").min(0).max(100_000).catch(0),
});

export type CategoryInput = z.output<typeof categorySchema>;
export type CategoryField = keyof CategoryInput;
