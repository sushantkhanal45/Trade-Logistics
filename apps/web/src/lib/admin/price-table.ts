import { productSchema } from "@/lib/validation/product";

// Rules for the quick price table (Admin → Products → Prices, FR-09 "bulk edit"). Used by
// the table in the browser and by the save action, so it holds no database code. Prices
// and minimum orders follow the product form's own rules (lib/validation/product.ts).

/** Rows the table loads at most; past this staff filter by category or search. */
export const PRICE_TABLE_LIMIT = 300;

/** One product as the table shows it. */
export type PriceRow = {
  id: string;
  nameEn: string;
  nameNe: string | null;
  unit: string;
  categoryName: string;
  status: "PUBLISHED" | "DRAFT";
  /** Null: "Ask for price". */
  pricePaisa: number | null;
  minOrderQty: number | null;
  inStock: boolean;
};

/** The three things the table edits, as stored. */
export type PriceValues = Pick<PriceRow, "pricePaisa" | "minOrderQty" | "inStock">;

/** What staff have in a row's boxes: text exactly as typed. */
export type PriceDraft = { price: string; minOrder: string; inStock: boolean };

export type PriceField = "price" | "minOrder" | "inStock";

/** A row sent to be saved: what staff typed, and the values they started from. */
export type PriceEdit = PriceDraft & { id: string; was: PriceValues };

export type CheckedDraft =
  | { ok: true; values: PriceValues; changed: PriceField[] }
  | { ok: false; errors: Partial<Record<"price" | "minOrder", string>> };

/** 3200, 3200.5: no grouping, so it reads back exactly. */
const amountText = (n: number | null) => (n === null ? "" : String(n));

export const draftOf = (v: PriceValues): PriceDraft => ({
  price: amountText(v.pricePaisa === null ? null : v.pricePaisa / 100),
  minOrder: amountText(v.minOrderQty),
  inStock: v.inStock,
});

/**
 * Short enough for the one line under a box in the table, so a message appearing never
 * moves the rows below (and the row staff are about to click).
 */
export const TABLE_ERRORS = { notNumber: "Numbers only", notPositive: "More than 0" } as const;

/**
 * Reads a row's boxes against what it started from: the new values and what changed, or
 * what to fix. The rules are the product form's; the messages are the table's own.
 */
export function checkDraft(was: PriceValues, draft: PriceDraft): CheckedDraft {
  const price = productSchema.shape.price.safeParse(draft.price);
  const minOrder = productSchema.shape.minOrderQty.safeParse(draft.minOrder);
  if (!price.success || !minOrder.success) {
    const zero = Number(draft.minOrder.replace(/,/g, "")) === 0;
    return {
      ok: false,
      errors: {
        price: price.success ? undefined : TABLE_ERRORS.notNumber,
        minOrder: minOrder.success ? undefined : zero ? TABLE_ERRORS.notPositive : TABLE_ERRORS.notNumber,
      },
    };
  }
  const values: PriceValues = {
    pricePaisa: price.data === null ? null : Math.round(price.data * 100),
    minOrderQty: minOrder.data,
    inStock: draft.inStock,
  };
  const changed: PriceField[] = [];
  if (values.pricePaisa !== was.pricePaisa) changed.push("price");
  if (values.minOrderQty !== was.minOrderQty) changed.push("minOrder");
  if (values.inStock !== was.inStock) changed.push("inStock");
  return { ok: true, values, changed };
}

/**
 * Doubled or halved, or more: worth a second look before saving (a slipped zero turns
 * 3,200 into 32,000). Only a warning; big real changes still save.
 */
export function isBigPriceChange(oldPaisa: number | null, newPaisa: number | null): boolean {
  if (oldPaisa === null || newPaisa === null || oldPaisa === 0) return false;
  return newPaisa >= oldPaisa * 2 || newPaisa * 2 <= oldPaisa;
}
