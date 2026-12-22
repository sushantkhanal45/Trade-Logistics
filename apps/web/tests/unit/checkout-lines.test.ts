import { describe, expect, it } from "vitest";
import { findLineProblems, priceLines } from "@/lib/checkout-lines";

type P = Parameters<typeof findLineProblems>[1] extends ReadonlyMap<string, infer V> ? V : never;

const product = (id: string, over: Partial<P> = {}): P => ({
  id,
  name: `Product ${id}`,
  unit: "kg",
  price: 100,
  minQty: null,
  cartAllowed: true,
  exportAllowed: true,
  ...over,
});
const catalog = (...ps: P[]) => new Map(ps.map((p) => [p.id, p]));

describe("findLineProblems", () => {
  it("accepts a cart of priced, orderable products", () => {
    expect(findLineProblems([{ productId: "a", quantity: 2 }], catalog(product("a")), true)).toEqual({});
  });

  it("marks missing, blocked and unpriced products as unavailable", () => {
    const products = catalog(product("blocked", { cartAllowed: false }), product("ask", { price: null }));
    const lines = ["gone", "blocked", "ask"].map((productId) => ({ productId, quantity: 1 }));
    expect(findLineProblems(lines, products, true)).toEqual({
      gone: "unavailable",
      blocked: "unavailable",
      ask: "unavailable",
    });
  });

  it("refuses non-export products only for orders from abroad", () => {
    const products = catalog(product("local", { exportAllowed: false }));
    const lines = [{ productId: "local", quantity: 1 }];
    expect(findLineProblems(lines, products, true)).toEqual({});
    expect(findLineProblems(lines, products, false)).toEqual({ local: "notForExport" });
  });

  it("enforces the minimum quantity", () => {
    const products = catalog(product("bulk", { minQty: 10 }));
    expect(findLineProblems([{ productId: "bulk", quantity: 9.5 }], products, true)).toEqual({ bulk: "belowMinimum" });
    expect(findLineProblems([{ productId: "bulk", quantity: 10 }], products, true)).toEqual({});
  });

  it("reports unavailable before the export rule", () => {
    const products = catalog(product("x", { cartAllowed: false, exportAllowed: false }));
    expect(findLineProblems([{ productId: "x", quantity: 1 }], products, false)).toEqual({ x: "unavailable" });
  });
});

describe("priceLines", () => {
  it("prices each line in paisa and adds up the subtotal", () => {
    const products = catalog(product("rice", { price: 3200 }), product("dal", { price: 185.5 }));
    const { items, subtotalPaisa } = priceLines(
      [
        { productId: "rice", quantity: 2 },
        { productId: "dal", quantity: 3 },
      ],
      products,
    );
    expect(items.map((i) => [i.unitPricePaisa, i.lineTotalPaisa])).toEqual([
      [320_000, 640_000],
      [18_550, 55_650],
    ]);
    expect(subtotalPaisa).toBe(695_650);
  });

  it("rounds fractional prices and quantities to whole paisa", () => {
    const products = catalog(product("a", { price: 33.335 }));
    const { items, subtotalPaisa } = priceLines([{ productId: "a", quantity: 1.5 }], products);
    expect(items[0].unitPricePaisa).toBe(3334);
    expect(items[0].lineTotalPaisa).toBe(5001);
    expect(Number.isInteger(subtotalPaisa)).toBe(true);
  });

  it("copies the catalog name and unit onto the order line", () => {
    const { items } = priceLines([{ productId: "a", quantity: 1 }], catalog(product("a", { name: "Basmati Rice", unit: "25 kg bag" })));
    expect(items[0]).toMatchObject({ productId: "a", name: "Basmati Rice", unit: "25 kg bag", quantity: 1 });
  });

  it("refuses to price a product without a price", () => {
    expect(() => priceLines([{ productId: "a", quantity: 1 }], catalog(product("a", { price: null })))).toThrow();
  });
});
