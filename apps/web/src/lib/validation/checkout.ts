import { z } from "zod";
import { HOME_COUNTRY, isCountryCode } from "@/lib/countries";
import { isPreferredDateAllowed } from "@/lib/calendar-day";
import { internationalPhone, nepalMobile, optionalEmail, optionalText, requiredText } from "./common";

export const CHECKOUT_MAX_LINES = 50;

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

export const checkoutLineSchema = z.object({
  productId: objectId,
  quantity: z.number("quantity").positive("quantity").max(1_000_000, "quantity"),
});

const mustBeChecked = z.literal(true, { error: "consent" });

/** Optional; a YYYY-MM-DD day from today in Nepal up to a year ahead. Empty becomes undefined. */
const preferredDate = z
  .string()
  .trim()
  .refine((v) => v === "" || isPreferredDateAllowed(v), "date")
  .transform((v) => v || undefined);

/**
 * The buyer and where the goods go: the same fields and rules for the website checkout
 * and for orders staff enter from WhatsApp.
 */
export const buyerFields = {
  country: z.string().refine(isCountryCode, "country"),
  name: requiredText(80),
  phone: z.string().trim(),
  email: optionalEmail,
  fulfilment: z.enum(["DELIVERY", "PICKUP"], { error: "required" }),
  address: optionalText(200),
  city: optionalText(80),
  region: optionalText(80),
  postalCode: optionalText(20),
  preferredDate,
  notes: optionalText(500),
};

type BuyerValues = { country: string; phone: string; fulfilment: string; address?: string; city?: string };

/**
 * Rules that depend on the country (phone format, pickup, city), for superRefine so each
 * error lands on its own field. Run with `when: () => true` so every error shows at once;
 * the values may then be partly invalid, hence the String() guards.
 */
export function checkBuyer(v: BuyerValues, ctx: z.RefinementCtx): void {
  const domestic = v.country === HOME_COUNTRY;
  const phone = (domestic ? nepalMobile : internationalPhone).safeParse(String(v.phone ?? ""));
  if (!phone.success) ctx.addIssue({ code: "custom", path: ["phone"], message: domestic ? "mobile" : "phone" });
  if (!domestic && v.fulfilment === "PICKUP") ctx.addIssue({ code: "custom", path: ["fulfilment"], message: "required" });
  if (v.fulfilment === "DELIVERY" && !v.address) ctx.addIssue({ code: "custom", path: ["address"], message: "required" });
  if (!domestic && !v.city) ctx.addIssue({ code: "custom", path: ["city"], message: "required" });
}

/** Normalises the phone and drops the address parts that don't apply. */
export function normaliseBuyer<T extends BuyerValues & { region?: string; postalCode?: string }>(v: T): T {
  const domestic = v.country === HOME_COUNTRY;
  return {
    ...v,
    phone: (domestic ? nepalMobile : internationalPhone).parse(v.phone),
    // Nepal addresses are one free-text line (municipality, ward, district); city/postcode are for abroad.
    city: domestic ? undefined : v.city,
    region: domestic ? undefined : v.region,
    postalCode: domestic ? undefined : v.postalCode,
    address: v.fulfilment === "PICKUP" ? undefined : v.address,
  };
}

/** FR-13 guest checkout, FR-19 international orders. */
export const checkoutSchema = z
  .object({
    ...buyerFields,
    whatsappConsent: mustBeChecked,
    /** Terms and refund policy, and that prices are estimates the seller confirms. */
    termsAccepted: mustBeChecked,
    lines: z.array(checkoutLineSchema).min(1, "items").max(CHECKOUT_MAX_LINES, "items"),
  })
  .superRefine(checkBuyer, { when: () => true })
  .transform(normaliseBuyer);

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutData = z.output<typeof checkoutSchema>;
