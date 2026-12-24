"use server";

import mongoose from "mongoose";
import { updateTag } from "next/cache";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { CATALOG_TAG } from "@/lib/catalog";
import { checkDraft, PRICE_TABLE_LIMIT, type PriceEdit, type PriceValues } from "@/lib/admin/price-table";
import { AuditLogModel, PriceChangeModel, ProductModel } from "@/models";

/** A row not saved because the product changed (or was deleted) after the table was opened. */
export type SkippedRow = { id: string; current: PriceValues | null };

export type SavePricesResult =
  | { ok: true; saved: number; skipped: SkippedRow[] }
  | { ok: false; message: string; errors?: Record<string, Partial<Record<"price" | "minOrder", string>>> };

const amount = z.number().nonnegative().nullable();
const editSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i),
  price: z.string().max(30),
  minOrder: z.string().max(30),
  inStock: z.boolean(),
  was: z.object({ pricePaisa: amount, minOrderQty: amount, inStock: z.boolean() }),
});
const editsSchema = z.array(editSchema).min(1).max(PRICE_TABLE_LIMIT);

/**
 * Saves the rows staff changed in the quick price table, in one transaction with a
 * price-history entry for each new price (FR-09) and one audit entry.
 *
 * A row saves only if its price, minimum order and stock are still what the table showed:
 * if someone changed them meanwhile (on the product page, an import or another table),
 * that row is left alone and comes back with its current values instead of being overwritten.
 */
export async function savePrices(input: PriceEdit[]): Promise<SavePricesResult> {
  const admin = await requireAdmin();

  const parsed = editsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "These changes could not be read. Reload the page and try again." };

  const errors: NonNullable<Extract<SavePricesResult, { ok: false }>["errors"]> = {};
  const writes: { id: string; was: PriceValues; values: PriceValues; priceChanged: boolean }[] = [];
  for (const edit of parsed.data) {
    const checked = checkDraft(edit.was, edit);
    if (!checked.ok) errors[edit.id] = checked.errors;
    else if (checked.changed.length > 0) {
      writes.push({ id: edit.id, was: edit.was, values: checked.values, priceChanged: checked.changed.includes("price") });
    }
  }
  if (Object.keys(errors).length > 0) return { ok: false, message: "Fix the marked entries, then save again.", errors };
  if (writes.length === 0) return { ok: true, saved: 0, skipped: [] };

  let savedIds: string[] = [];
  let skippedIds: string[] = [];
  try {
    await connectDb();
    await mongoose.connection.transaction(async (session) => {
      // The driver may run this again after a transient error: start clean each time.
      savedIds = [];
      skippedIds = [];
      for (const w of writes) {
        const result = await ProductModel.updateOne(
          // null also matches a field the product never had.
          { _id: w.id, estimatedPricePaisa: w.was.pricePaisa, minOrderQty: w.was.minOrderQty, inStock: w.was.inStock },
          { $set: { estimatedPricePaisa: w.values.pricePaisa, minOrderQty: w.values.minOrderQty, inStock: w.values.inStock } },
          { session, runValidators: true },
        );
        (result.matchedCount === 1 ? savedIds : skippedIds).push(w.id);
      }
      const saved = new Set(savedIds);
      const priceChanges = writes
        .filter((w) => w.priceChanged && saved.has(w.id))
        .map((w) => ({ productId: w.id, oldPricePaisa: w.was.pricePaisa, newPricePaisa: w.values.pricePaisa, changedById: admin.id }));
      if (priceChanges.length) await PriceChangeModel.insertMany(priceChanges, { session });
      if (savedIds.length) {
        await AuditLogModel.create(
          [
            {
              actorId: admin.id,
              action: "product.prices",
              entity: "Product",
              entityId: "price-table",
              data: { updated: savedIds.length, priceChanges: priceChanges.length, productIds: savedIds },
            },
          ],
          { session },
        );
      }
    });
  } catch (err) {
    console.error("savePrices failed", err);
    return { ok: false, message: "Could not save. Nothing was changed; please try again." };
  }

  const current = skippedIds.length
    ? await ProductModel.find({ _id: { $in: skippedIds } }).select("estimatedPricePaisa minOrderQty inStock").lean()
    : [];
  const byId = new Map(current.map((p) => [p._id.toString(), p]));
  const skipped: SkippedRow[] = skippedIds.map((id) => {
    const p = byId.get(id);
    return {
      id,
      current: p ? { pricePaisa: p.estimatedPricePaisa ?? null, minOrderQty: p.minOrderQty ?? null, inStock: p.inStock } : null,
    };
  });

  if (savedIds.length) updateTag(CATALOG_TAG);
  return { ok: true, saved: savedIds.length, skipped };
}
