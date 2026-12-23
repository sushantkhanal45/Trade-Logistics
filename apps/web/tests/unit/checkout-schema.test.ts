import { describe, expect, it } from "vitest";
import { addDays, nepalToday } from "@/lib/calendar-day";
import { checkoutSchema, CHECKOUT_MAX_LINES, type CheckoutInput } from "@/lib/validation/checkout";

const PRODUCT = "6b2a0f9d4991aa927904be1f";

const nepal = (over: Partial<CheckoutInput> = {}): CheckoutInput => ({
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
  whatsappConsent: true,
  termsAccepted: true,
  lines: [{ productId: PRODUCT, quantity: 1 }],
  ...over,
});

const errorPaths = (input: CheckoutInput) => {
  const r = checkoutSchema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
};

describe("checkoutSchema: Nepal", () => {
  it("accepts a complete order and normalises the mobile number", () => {
    const r = checkoutSchema.parse(nepal({ phone: "+977 980-000-0000", email: " Buyer@Example.COM " }));
    expect(r.phone).toBe("9800000000");
    expect(r.email).toBe("buyer@example.com");
  });

  it("rejects numbers that aren't Nepal mobiles", () => {
    expect(errorPaths(nepal({ phone: "014000000" }))).toContain("phone");
    expect(errorPaths(nepal({ phone: "+919800000000" }))).toContain("phone");
  });

  it("needs an address for delivery but not for pickup, and drops it for pickup", () => {
    expect(errorPaths(nepal({ address: "" }))).toContain("address");
    const pickup = checkoutSchema.parse(nepal({ fulfilment: "PICKUP" }));
    expect(pickup.address).toBeUndefined();
  });

  it("ignores city, region and postcode inside Nepal", () => {
    const r = checkoutSchema.parse(nepal({ city: "Butwal", region: "Lumbini", postalCode: "32900" }));
    expect([r.city, r.region, r.postalCode]).toEqual([undefined, undefined, undefined]);
  });

  it("needs both consent boxes ticked", () => {
    expect(errorPaths(nepal({ whatsappConsent: false as true }))).toContain("whatsappConsent");
    expect(errorPaths(nepal({ termsAccepted: false as true }))).toContain("termsAccepted");
  });

  it("takes an optional preferred date from today up to a year ahead", () => {
    const today = nepalToday();
    expect(checkoutSchema.parse(nepal()).preferredDate).toBeUndefined();
    expect(checkoutSchema.parse(nepal({ preferredDate: today })).preferredDate).toBe(today);
    expect(checkoutSchema.parse(nepal({ preferredDate: addDays(today, 365) })).preferredDate).toBe(addDays(today, 365));
    for (const bad of [addDays(today, -1), addDays(today, 366), "2027-02-30", "5/1/2027"]) {
      expect(errorPaths(nepal({ preferredDate: bad }))).toEqual(["preferredDate"]);
    }
  });

  it("reports every error at once", () => {
    const paths = errorPaths(nepal({ name: "", phone: "123", address: "", whatsappConsent: false as true }));
    expect(paths).toEqual(expect.arrayContaining(["name", "phone", "address", "whatsappConsent"]));
  });
});

describe("checkoutSchema: abroad", () => {
  const india = (over: Partial<CheckoutInput> = {}) =>
    nepal({ country: "IN", phone: "+91 98000 00000", city: "Gorakhpur", region: "UP", postalCode: "273001", ...over });

  it("accepts an international number with country code and keeps the city", () => {
    const r = checkoutSchema.parse(india());
    expect(r.phone).toBe("+919800000000");
    expect(r.city).toBe("Gorakhpur");
  });

  it("still accepts a Nepal mobile for a buyer abroad", () => {
    expect(checkoutSchema.parse(india({ phone: "9800000000" })).phone).toBe("9800000000");
  });

  it("needs a city, and doesn't allow pickup", () => {
    expect(errorPaths(india({ city: "" }))).toContain("city");
    expect(errorPaths(india({ fulfilment: "PICKUP" }))).toContain("fulfilment");
  });

  it("rejects a number without a country code", () => {
    expect(errorPaths(india({ phone: "09800000000" }))).toContain("phone");
  });

  it("rejects an unknown country code", () => {
    expect(errorPaths(nepal({ country: "XX" }))).toContain("country");
  });
});

describe("checkoutSchema: cart lines", () => {
  it("needs at least one line and at most the maximum", () => {
    expect(errorPaths(nepal({ lines: [] }))).toContain("lines");
    const many = Array.from({ length: CHECKOUT_MAX_LINES + 1 }, () => ({ productId: PRODUCT, quantity: 1 }));
    expect(errorPaths(nepal({ lines: many }))).toContain("lines");
  });

  it("rejects bad product ids and non-positive quantities", () => {
    expect(errorPaths(nepal({ lines: [{ productId: "not-an-id", quantity: 1 }] }))).toContain("lines.0.productId");
    expect(errorPaths(nepal({ lines: [{ productId: PRODUCT, quantity: 0 }] }))).toContain("lines.0.quantity");
  });
});
