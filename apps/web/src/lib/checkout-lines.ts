import type { ProductSummary } from "@/lib/catalog";

/** Why a cart line can't be ordered as it stands. */
export type LineProblem = "unavailable" | "notForExport" | "belowMinimum";

export type CartLine = { productId: string; quantity: number };

export type OrderItem = {
  productId: string;
  name: string;
  unit: string;
  quantity: number;
  unitPricePaisa: number;
  lineTotalPaisa: number;
};

type Pricing = Pick<ProductSummary, "id" | "name" | "unit" | "price" | "minQty" | "cartAllowed" | "exportAllowed">;

/**
 * FR-12 / FR-19. What stops each line from being ordered, keyed by product id; empty when
 * the whole cart can go through. `domestic` is false for orders from outside Nepal.
 */
export function findLineProblems(
  lines: readonly CartLine[],
  products: ReadonlyMap<string, Pricing>,
  domestic: boolean,
): Record<string, LineProblem> {
  const problems: Record<string, LineProblem> = {};
  for (const line of lines) {
    const p = products.get(line.productId);
    if (!p || !p.cartAllowed || p.price === null) problems[line.productId] = "unavailable";
    else if (!domestic && !p.exportAllowed) problems[line.productId] = "notForExport";
    else if (p.minQty && line.quantity < p.minQty) problems[line.productId] = "belowMinimum";
  }
  return problems;
}

/**
 * One line's price in paisa. The checkout page and the server both use this, so the
 * total a buyer sees matches the order to the paisa.
 */
export function linePaisa(price: number, quantity: number): { unitPricePaisa: number; lineTotalPaisa: number } {
  const unitPricePaisa = Math.round(price * 100);
  return { unitPricePaisa, lineTotalPaisa: Math.round(unitPricePaisa * quantity) };
}

/**
 * Prices the cart from the catalog, in paisa so totals add up exactly. Call it only after
 * findLineProblems returned nothing: every product must be present and priced.
 */
export function priceLines(
  lines: readonly CartLine[],
  products: ReadonlyMap<string, Pricing>,
): { items: OrderItem[]; subtotalPaisa: number } {
  const items = lines.map((line) => {
    const p = products.get(line.productId);
    if (!p || p.price === null) throw new Error(`No price for product ${line.productId}`);
    return { productId: p.id, name: p.name, unit: p.unit, quantity: line.quantity, ...linePaisa(p.price, line.quantity) };
  });
  return { items, subtotalPaisa: items.reduce((sum, i) => sum + i.lineTotalPaisa, 0) };
}
