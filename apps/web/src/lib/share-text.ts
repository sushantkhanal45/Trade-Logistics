import type { Locale } from "@/i18n/config";
import { formatNpr, formatQuantity } from "./format";

type Words = { per: string; minOrder: string; askForPrice: string; descriptionFallback: string };

/**
 * The line under a product's title in search results and link previews:
 * "NPR 3,200 per 25 kg bag. Minimum order 2 × 25 kg bag. Long-grain basmati rice…".
 * Price first, because it is what a buyer looking at a shared link wants to know.
 * Not yet cut to length; pass it through snippet().
 */
export function productShareText(
  product: { price: number | null; unit: string; minQty: number | null; description: string | null },
  locale: Locale,
  t: Words,
): string {
  const parts = [
    product.price !== null ? `${formatNpr(product.price, locale)} ${t.per} ${product.unit}` : t.askForPrice,
    product.minQty ? `${t.minOrder} ${formatQuantity(product.minQty, product.unit, locale)}` : null,
    product.description ?? t.descriptionFallback,
  ];
  return parts
    .filter((p): p is string => Boolean(p))
    .map((p) => {
      const text = p.trim().replace(/[.।]$/, "");
      // Each sentence ends the way its own language does: a description with no Nepali
      // version is shown in English on the Nepali page, and shouldn't end in a danda.
      return `${text}${DEVANAGARI.test(text) ? "।" : "."}`;
    })
    .join(" ");
}

const DEVANAGARI = /[\u0900-\u097F]/;
