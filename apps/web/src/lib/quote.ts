import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connectDb } from "./db";
import { CATALOG_TAG } from "./catalog";
import { ProductModel } from "@/models";
import type { Locale } from "@/i18n/config";

/** A catalog product the buyer can pick when asking for a price on the contact form. */
export type QuoteProductOption = {
  id: string;
  slug: string;
  name: string;
  unit: string;
  minQty: number | null;
};

/**
 * Every published product, priced or not: buyers can ask the price of anything we supply.
 * Name and unit are in the page's language, falling back to English.
 */
export async function getQuoteProductOptions(locale: Locale): Promise<QuoteProductOption[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  await connectDb();
  const rows = await ProductModel.find({ status: "PUBLISHED" })
    .sort({ sortOrder: 1 })
    .select({ slug: 1, nameEn: 1, nameNe: 1, unit: 1, unitNe: 1, minOrderQty: 1 })
    .lean();

  return rows.map((p) => ({
    id: String(p._id),
    slug: p.slug,
    name: (locale === "ne" && p.nameNe) || p.nameEn,
    unit: (locale === "ne" && p.unitNe) || p.unit,
    minQty: p.minOrderQty ?? null,
  }));
}
