import { describe, expect, it } from "vitest";
import { applyLineEdits, lineEditsSchema, rupeesToPaisa, type EditableLine } from "@/lib/admin/order-edit";

const rice: EditableLine = { lineId: "a", name: "Basmati rice", unit: "25 kg bag", quantity: 2, unitPricePaisa: 320_000 };
const oil: EditableLine = { lineId: "b", name: "Mustard oil", unit: "litre", quantity: 5, unitPricePaisa: 31_050 };

describe("applyLineEdits", () => {
  it("recalculates lines and subtotal, and lists what changed", () => {
    const r = applyLineEdits([rice, oil], [
      { lineId: "a", quantity: 3, unitPricePaisa: 300_000 },
      { lineId: "b", quantity: 5, unitPricePaisa: 31_050 },
    ]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lines.map((l) => l.lineTotalPaisa)).toEqual([900_000, 155_250]);
    expect(r.subtotalPaisa).toBe(1_055_250);
    expect(r.changes).toEqual([{ name: "Basmati rice", unit: "25 kg bag", quantity: [2, 3], unitPricePaisa: [320_000, 300_000] }]);
  });

  it("removes lines left out, and records the removal", () => {
    const r = applyLineEdits([rice, oil], [{ lineId: "a", quantity: 2, unitPricePaisa: 320_000 }]);
    expect(r.ok && r.lines.map((l) => l.lineId)).toEqual(["a"]);
    expect(r.ok && r.changes).toEqual([{ name: "Mustard oil", unit: "litre", removed: true }]);
    expect(r.ok && r.subtotalPaisa).toBe(640_000);
  });

  it("rounds fractional quantities to the paisa, like checkout", () => {
    const r = applyLineEdits([oil], [{ lineId: "b", quantity: 2.5, unitPricePaisa: 31_055 }]);
    expect(r.ok && r.lines[0]!.lineTotalPaisa).toBe(77_638); // 77,637.5 rounds up
  });

  it("refuses an order with no items left", () => {
    expect(applyLineEdits([rice], [])).toMatchObject({ ok: false, message: expect.stringContaining("cancel the order") });
  });

  it("refuses when nothing changed", () => {
    expect(applyLineEdits([rice], [{ lineId: "a", quantity: 2, unitPricePaisa: 320_000 }])).toEqual({ ok: false, message: "Nothing changed." });
  });

  it("refuses a line that isn't on the order, or the same line twice", () => {
    expect(applyLineEdits([rice], [{ lineId: "zzz", quantity: 1, unitPricePaisa: 1 }]).ok).toBe(false);
    const twice = applyLineEdits([rice, oil], [
      { lineId: "a", quantity: 1, unitPricePaisa: 1 },
      { lineId: "a", quantity: 2, unitPricePaisa: 1 },
    ]);
    expect(twice.ok).toBe(false);
  });
});

describe("lineEditsSchema", () => {
  it("refuses zero or negative quantities and prices with fractions of a paisa", () => {
    expect(lineEditsSchema.safeParse([{ lineId: "a", quantity: 0, unitPricePaisa: 100 }]).success).toBe(false);
    expect(lineEditsSchema.safeParse([{ lineId: "a", quantity: 1, unitPricePaisa: -1 }]).success).toBe(false);
    expect(lineEditsSchema.safeParse([{ lineId: "a", quantity: 1, unitPricePaisa: 10.5 }]).success).toBe(false);
    expect(lineEditsSchema.safeParse([{ lineId: "a", quantity: 1, unitPricePaisa: 0 }]).success).toBe(true); // a free item is allowed
  });
});

describe("rupeesToPaisa", () => {
  it.each([
    ["1500", 150_000],
    ["1,500.50", 150_050],
    [" 0.05 ", 5],
    ["0", 0],
  ])("reads %s", (text, paisa) => expect(rupeesToPaisa(text)).toBe(paisa));

  it.each(["", "abc", "-5", "1.234", "1e3"])("refuses %s", (text) => expect(rupeesToPaisa(text)).toBeNull());
});
