import { describe, expect, it } from "vitest";
import { internationalPhone, latinDigits, nepalMobile } from "@/lib/validation/common";

describe("latinDigits", () => {
  it("turns Nepali digits into Latin ones and leaves the rest", () => {
    expect(latinDigits("९८०१२३४५६७")).toBe("9801234567");
    expect(latinDigits("+९७७ 98-0")).toBe("+977 98-0");
  });
});

describe("nepalMobile", () => {
  it("accepts a number typed on a Nepali keyboard", () => {
    expect(nepalMobile.parse("९८०००००००१")).toBe("9800000001");
    expect(nepalMobile.parse("+९७७ ९८०-०००-०००१")).toBe("9800000001");
  });

  it("still accepts Latin digits with a country code, and refuses short numbers", () => {
    expect(nepalMobile.parse("+977 980-1234567")).toBe("9801234567");
    expect(nepalMobile.safeParse("९८००००००१").success).toBe(false);
    expect(nepalMobile.safeParse("9501234567").success).toBe(false);
  });
});

describe("internationalPhone", () => {
  it("normalises Nepali digits before checking", () => {
    expect(internationalPhone.parse("९८०००००००१")).toBe("9800000001");
    expect(internationalPhone.parse("+91 98765 43210")).toBe("+919876543210");
  });
});
