import { z } from "zod";
import { nepalMobile, optionalEmail, optionalText, requiredText } from "./common";

export const QUOTE_MAX_ITEMS = 20;

/** Honeypot field name: hidden from people, filled by bots. */
export const HONEYPOT_FIELD = "company_website";

export const quoteItemSchema = z.object({
  /** Set when the buyer picked a catalog product; the server re-reads its name and unit. */
  productId: z
    .string()
    .regex(/^[a-f\d]{24}$/i)
    .optional(),
  name: requiredText(120),
  quantity: z.coerce.number("quantity").positive("quantity").max(10_000_000, "quantity"),
  unit: requiredText(40),
});

export const quoteSchema = z.object({
  name: requiredText(80),
  mobile: nepalMobile,
  email: optionalEmail,
  businessName: optionalText(120),
  deliveryLocation: requiredText(160),
  message: optionalText(1000),
  items: z.array(quoteItemSchema).min(1, "items").max(QUOTE_MAX_ITEMS, "items"),
});

export type QuoteInput = z.input<typeof quoteSchema>;
export type QuoteData = z.output<typeof quoteSchema>;
export type QuoteItemInput = z.input<typeof quoteItemSchema>;

/** Error keys the form translates; mirrors the messages used in the schemas above. */
export type FieldErrorKey = "required" | "tooLong" | "mobile" | "email" | "quantity" | "items";
