"use server";

import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { getProductsByIds, type ProductSummary } from "@/lib/catalog";

const input = z.object({
  ids: z.array(z.string().min(1).max(40)).max(100),
  locale: z.string(),
});

/** Current (uncached) product data for the items in a buyer's cart. */
export async function getCartProducts(raw: unknown): Promise<ProductSummary[]> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return [];
  const { ids, locale } = parsed.data;
  return getProductsByIds([...new Set(ids)], isLocale(locale) ? locale : "en");
}
