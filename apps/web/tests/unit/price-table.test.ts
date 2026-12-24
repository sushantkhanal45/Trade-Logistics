import { describe, expect, it } from "vitest";
import { checkDraft, draftOf, isBigPriceChange, type PriceValues } from "@/lib/admin/price-table";

const was: PriceValues = { pricePaisa: 320_000, minOrderQty: 5, inStock: true };

describe("draftOf", () => {
  it("shows stored values as plain numbers that read back exactly", () => {
    expect(draftOf(was)).toEqual({ price: "3200", minOrder: "5", inStock: true });
    expect(draftOf({ pricePaisa: 320_050, minOrderQty: 2.5, inStock: false })).toEqual({ price: "3200.5", minOrder: "2.5", inStock: false });
    expect(draftOf({ pricePaisa: null, minOrderQty: null, inStock: true })).toEqual({ price: "", minOrder: "", inStock: true });
  });
});

describe("checkDraft", () => {
  it("sees no change when the boxes still hold the stored values", () => {
    expect(checkDraft(was, draftOf(was))).toEqual({ ok: true, values: was, changed: [] });
  });

  it("reads prices as typed, with commas and paisa", () => {
    const r = checkDraft(was, { ...draftOf(was), price: "3,250.75" });
    expect(r).toEqual({ ok: true, values: { ...was, pricePaisa: 325_075 }, changed: ["price"] });
  });

  it("treats an empty price as Ask for price, and an empty minimum as none", () => {
    const r = checkDraft(was, { price: "", minOrder: "", inStock: true });
    expect(r).toEqual({ ok: true, values: { pricePaisa: null, minOrderQty: null, inStock: true }, changed: ["price", "minOrder"] });
  });

  it("notes a stock change on its own", () => {
    expect(checkDraft(was, { ...draftOf(was), inStock: false })).toMatchObject({ ok: true, changed: ["inStock"] });
  });

  it("uses the product form's rules, with messages that fit under a box", () => {
    expect(checkDraft(was, { price: "32OO", minOrder: "0", inStock: true })).toEqual({
      ok: false,
      errors: { price: "Numbers only", minOrder: "More than 0" },
    });
    expect(checkDraft(was, { price: "3200", minOrder: "ten", inStock: true })).toEqual({
      ok: false,
      errors: { price: undefined, minOrder: "Numbers only" },
    });
    expect(checkDraft(was, { ...draftOf(was), price: "-5" }).ok).toBe(false);
    expect(checkDraft(was, { ...draftOf(was), price: "12.345" }).ok).toBe(false);
  });
});

describe("isBigPriceChange", () => {
  it("flags a price doubled or halved, or more", () => {
    expect(isBigPriceChange(320_000, 640_000)).toBe(true);
    expect(isBigPriceChange(320_000, 3_200_000)).toBe(true);
    expect(isBigPriceChange(320_000, 160_000)).toBe(true);
    expect(isBigPriceChange(320_000, 639_900)).toBe(false);
    expect(isBigPriceChange(320_000, 160_100)).toBe(false);
  });

  it("says nothing when there is no price to compare", () => {
    expect(isBigPriceChange(null, 100)).toBe(false);
    expect(isBigPriceChange(100, null)).toBe(false);
    expect(isBigPriceChange(0, 100)).toBe(false);
  });
});
