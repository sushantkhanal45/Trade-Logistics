import { z } from "zod";
import { HOME_COUNTRY } from "@/lib/countries";
import { buyerFields, checkBuyer, normaliseBuyer } from "@/lib/validation/checkout";
import { lineTotal, MAX_PRICE_PAISA, MAX_QUANTITY } from "./order-edit";

// FR-04: "Customers can order through WhatsApp or through the website cart. A bill is
// issued for every order." Staff enter a WhatsApp order here so it gets an order number,
// a sheet row, the buyer's order page and, once paid, an invoice, like a website order.
// Plain functions, shared by the admin form and the server action, so both agree.

export const MANUAL_MAX_LINES = 50;

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Pick the product again.");

/** A catalogue product (name and unit from the catalogue) or an item typed in by hand. */
export const manualLineSchema = z
  .object({
    productId: objectId.nullable(),
    name: z.string().trim().max(120, "Keep the name under 120 characters."),
    unit: z.string().trim().max(40, "Keep the unit under 40 characters."),
    quantity: z.number("Enter a quantity.").positive("Quantity must be more than 0.").max(MAX_QUANTITY, "That quantity is too large."),
    unitPricePaisa: z
      .number("Enter the price in rupees, e.g. 1500 or 1500.50.")
      .int("Use at most 2 decimal places.")
      .min(0, "The price can't be negative.")
      .max(MAX_PRICE_PAISA, "That price is too large."),
  })
  .superRefine((l, ctx) => {
    if (l.productId) return;
    if (!l.name) ctx.addIssue({ code: "custom", path: ["name"], message: "Name the item." });
    if (!l.unit) ctx.addIssue({ code: "custom", path: ["unit"], message: "Give the unit, e.g. kg or bag." });
  });

export type ManualLine = z.infer<typeof manualLineSchema>;

export const manualOrderSchema = z
  .object({
    ...buyerFields,
    /** The language the buyer wrote in: their order page and messages use it. */
    locale: z.enum(["en", "ne"]),
    lines: z.array(manualLineSchema).min(1, "Add at least one item.").max(MANUAL_MAX_LINES, `At most ${MANUAL_MAX_LINES} items.`),
    /** Null: not agreed yet. Abroad, the order then waits for freight like a website order. */
    deliveryChargePaisa: z
      .number("Enter the charge in rupees, e.g. 500, or leave it empty.")
      .int("Use at most 2 decimal places.")
      .min(0, "The charge can't be negative.")
      .max(MAX_PRICE_PAISA, "That charge is too large.")
      .nullable(),
  })
  .superRefine(checkBuyer, { when: () => true })
  .transform(normaliseBuyer);

export type ManualOrderInput = z.input<typeof manualOrderSchema>;
export type ManualOrderData = z.output<typeof manualOrderSchema>;

/** The shared buyer rules return message keys (translated on the website); staff read English. */
const BUYER_ERRORS: Record<string, string> = {
  required: "Required.",
  tooLong: "Too long.",
  mobile: "Enter a 10-digit Nepal mobile number starting with 96, 97 or 98.",
  phone: "Write it with the country code, e.g. +91 98765 43210.",
  email: "Enter a valid email or leave it empty.",
  country: "Choose a country.",
  date: "Choose a date from today up to a year ahead.",
};

/** First error per field path, in English, e.g. { phone: "...", "lines.0.quantity": "..." }. */
export function manualOrderErrors(issues: readonly z.core.$ZodIssue[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[issue.path.join(".")] ??= BUYER_ERRORS[issue.message] ?? issue.message;
  return errors;
}

/** What the order needs from the catalogue for each picked product. */
export type CatalogueItem = { id: string; nameEn: string; unit: string };

/**
 * The order's lines: picked products take their English name and unit from the catalogue
 * (the admin and the sheet are in English); the price is what staff agreed with the buyer.
 */
export function buildManualItems(
  lines: readonly ManualLine[],
  catalogue: ReadonlyMap<string, CatalogueItem>,
):
  | { ok: true; items: { productId: string | null; name: string; unit: string; quantity: number; unitPricePaisa: number; lineTotalPaisa: number }[]; subtotalPaisa: number }
  | { ok: false; line: number; message: string } {
  const items = [];
  for (const [i, l] of lines.entries()) {
    const product = l.productId ? catalogue.get(l.productId) : null;
    if (l.productId && !product) return { ok: false, line: i, message: "This product was deleted meanwhile. Pick another or type the item." };
    items.push({
      productId: product?.id ?? null,
      name: product?.nameEn ?? l.name,
      unit: product?.unit ?? l.unit,
      quantity: l.quantity,
      unitPricePaisa: l.unitPricePaisa,
      lineTotalPaisa: lineTotal(l.unitPricePaisa, l.quantity),
    });
  }
  return { ok: true, items, subtotalPaisa: items.reduce((sum, l) => sum + l.lineTotalPaisa, 0) };
}

/**
 * Where a new WhatsApp order starts. Like the website: in Nepal the buyer pays now; abroad
 * the order waits until freight is confirmed, unless staff already agreed the charge.
 */
export function manualOrderStart(country: string, deliveryChargePaisa: number | null): "PENDING_PAYMENT" | "AWAITING_CONFIRMATION" {
  return country === HOME_COUNTRY || deliveryChargePaisa !== null ? "PENDING_PAYMENT" : "AWAITING_CONFIRMATION";
}
