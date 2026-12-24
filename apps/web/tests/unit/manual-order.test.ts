import { describe, expect, it } from "vitest";
import { orderLinkMessage } from "@/lib/admin/buyer-messages";
import {
  buildManualItems,
  MANUAL_MAX_LINES,
  manualOrderErrors,
  manualOrderSchema,
  manualOrderStart,
  type CatalogueItem,
  type ManualOrderInput,
} from "@/lib/admin/manual-order";

const RICE = "6b2a0f9d4991aa927904be1f";
const GONE = "6b2a0f9d4991aa927904be20";

const order = (over: Partial<ManualOrderInput> = {}): ManualOrderInput => ({
  locale: "en",
  country: "NP",
  name: "Ram Bahadur",
  phone: "9800000000",
  email: "",
  fulfilment: "DELIVERY",
  address: "Ward 5, Kapilvastu",
  city: "",
  region: "",
  postalCode: "",
  preferredDate: "",
  notes: "",
  lines: [{ productId: RICE, name: "", unit: "", quantity: 2, unitPricePaisa: 250000 }],
  deliveryChargePaisa: null,
  ...over,
});

const errors = (input: ManualOrderInput) => {
  const r = manualOrderSchema.safeParse(input);
  return r.success ? {} : manualOrderErrors(r.error.issues);
};

describe("manualOrderSchema", () => {
  it("accepts a catalogue order and normalises the buyer like checkout does", () => {
    const r = manualOrderSchema.parse(order({ phone: "+977 980-000-0000", email: " Buyer@Example.COM " }));
    expect(r.phone).toBe("9800000000");
    expect(r.email).toBe("buyer@example.com");
    expect(r.locale).toBe("en");
  });

  it("needs a name and unit only for items typed in by hand", () => {
    const e = errors(order({ lines: [{ productId: null, name: " ", unit: "", quantity: 1, unitPricePaisa: 100 }] }));
    expect(e["lines.0.name"]).toBe("Name the item.");
    expect(e["lines.0.unit"]).toBe("Give the unit, e.g. kg or bag.");
    expect(errors(order({ lines: [{ productId: null, name: "Mustard oil", unit: "litre", quantity: 1, unitPricePaisa: 100 }] }))).toEqual({});
  });

  it("rejects missing, zero and unparsed quantities and prices", () => {
    const e = errors(
      order({
        lines: [
          { productId: RICE, name: "", unit: "", quantity: 0, unitPricePaisa: Number.NaN },
          { productId: RICE, name: "", unit: "", quantity: Number.NaN, unitPricePaisa: -1 },
        ],
      }),
    );
    expect(e["lines.0.quantity"]).toBe("Quantity must be more than 0.");
    expect(e["lines.0.unitPricePaisa"]).toBe("Enter the price in rupees, e.g. 1500 or 1500.50.");
    expect(e["lines.1.quantity"]).toBe("Enter a quantity.");
    expect(e["lines.1.unitPricePaisa"]).toBe("The price can't be negative.");
  });

  it("allows a free item at price 0", () => {
    expect(errors(order({ lines: [{ productId: RICE, name: "", unit: "", quantity: 1, unitPricePaisa: 0 }] }))).toEqual({});
  });

  it("needs between 1 and the maximum number of lines", () => {
    expect(errors(order({ lines: [] })).lines).toBe("Add at least one item.");
    const line = { productId: RICE, name: "", unit: "", quantity: 1, unitPricePaisa: 100 };
    expect(errors(order({ lines: Array(MANUAL_MAX_LINES + 1).fill(line) })).lines).toBe(`At most ${MANUAL_MAX_LINES} items.`);
  });

  it("treats an empty charge as not agreed and rejects an unparsed one", () => {
    expect(manualOrderSchema.parse(order()).deliveryChargePaisa).toBeNull();
    expect(errors(order({ deliveryChargePaisa: Number.NaN })).deliveryChargePaisa).toBe("Enter the charge in rupees, e.g. 500, or leave it empty.");
  });

  it("applies the checkout buyer rules, in English for staff", () => {
    const e = errors(order({ name: "", phone: "014000000", address: "" }));
    expect(e.name).toBe("Required.");
    expect(e.phone).toMatch(/10-digit Nepal mobile/);
    expect(e.address).toBe("Required.");
  });

  it("needs a city and a country code abroad, and forbids pickup there", () => {
    const e = errors(order({ country: "IN", phone: "12345", city: "", fulfilment: "PICKUP" }));
    expect(e.phone).toMatch(/country code/);
    expect(Object.keys(e)).toEqual(expect.arrayContaining(["phone", "fulfilment", "city"]));
    expect(errors(order({ country: "IN", phone: "+91 98765 43210", city: "Gorakhpur", address: "Civil Lines" }))).toEqual({});
  });

  it("accepts pickup in Nepal without an address", () => {
    expect(errors(order({ fulfilment: "PICKUP", address: "" }))).toEqual({});
  });
});

describe("buildManualItems", () => {
  const catalogue = new Map<string, CatalogueItem>([[RICE, { id: RICE, nameEn: "Basmati Rice 25kg", unit: "bag" }]]);

  it("takes names and units from the catalogue and totals the lines", () => {
    const lines = manualOrderSchema.parse(
      order({
        lines: [
          { productId: RICE, name: "ignored", unit: "ignored", quantity: 2, unitPricePaisa: 250000 },
          { productId: null, name: "Mustard oil", unit: "litre", quantity: 1.5, unitPricePaisa: 33333 },
        ],
      }),
    ).lines;
    const r = buildManualItems(lines, catalogue);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.items[0]).toMatchObject({ productId: RICE, name: "Basmati Rice 25kg", unit: "bag", lineTotalPaisa: 500000 });
    expect(r.items[1]).toMatchObject({ productId: null, name: "Mustard oil", unit: "litre", lineTotalPaisa: 50000 });
    expect(r.subtotalPaisa).toBe(550000);
  });

  it("names the line whose product was deleted meanwhile", () => {
    const lines = manualOrderSchema.parse(
      order({
        lines: [
          { productId: RICE, name: "", unit: "", quantity: 1, unitPricePaisa: 100 },
          { productId: GONE, name: "", unit: "", quantity: 1, unitPricePaisa: 100 },
        ],
      }),
    ).lines;
    expect(buildManualItems(lines, catalogue)).toMatchObject({ ok: false, line: 1 });
  });
});

describe("manualOrderStart", () => {
  it("asks for payment in Nepal, and abroad once a charge is agreed", () => {
    expect(manualOrderStart("NP", null)).toBe("PENDING_PAYMENT");
    expect(manualOrderStart("IN", 150000)).toBe("PENDING_PAYMENT");
    expect(manualOrderStart("IN", 0)).toBe("PENDING_PAYMENT");
  });

  it("waits for confirmation abroad when freight isn't agreed", () => {
    expect(manualOrderStart("IN", null)).toBe("AWAITING_CONFIRMATION");
  });
});

describe("orderLinkMessage", () => {
  const base = { orderNo: "PITL-2026-12-00007", customerName: "Ram", totalPaisa: 550000, replaced: false } as const;
  const link = "https://example.com/en/order/PITL-2026-12-00007?t=abc";

  it("asks for payment with the total, and ends with the link", () => {
    const text = orderLinkMessage({ ...base, locale: "en", status: "PENDING_PAYMENT" }, link);
    expect(text).toContain("PITL-2026-12-00007");
    expect(text).toMatch(/5,500/);
    expect(text).toContain(link);
  });

  it("says freight comes first when the order waits for confirmation", () => {
    const text = orderLinkMessage({ ...base, locale: "en", status: "AWAITING_CONFIRMATION" }, link);
    expect(text).not.toMatch(/5,500/);
    expect(text).toContain(link);
  });

  it("warns that the old link stopped working when it replaces one", () => {
    const en = orderLinkMessage({ ...base, locale: "en", status: "PENDING_PAYMENT", replaced: true }, link);
    const ne = orderLinkMessage({ ...base, locale: "ne", status: "PENDING_PAYMENT", replaced: true }, link);
    expect(en).not.toBe(orderLinkMessage({ ...base, locale: "en", status: "PENDING_PAYMENT" }, link));
    expect(ne).toContain("पहिलेको लिङ्क अब चल्दैन");
  });
});
