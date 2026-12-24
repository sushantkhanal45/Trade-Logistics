import { describe, expect, it } from "vitest";
import { formatInrApprox, formatNpr, formatNumber, formatQuantity } from "@/lib/format";
import { slugify } from "@/lib/validation/product";

// Intl may put a no-break space after the currency code.
const plain = (s: string) => s.replace(/\u00a0/g, " ");

describe("formatNpr", () => {
  it("writes English amounts with lakh grouping and no decimals", () => {
    expect(plain(formatNpr(3200, "en"))).toBe("NPR 3,200");
    expect(plain(formatNpr(1234567, "en"))).toBe("NPR 12,34,567");
  });

  it("writes Nepali amounts as रु. with Devanagari digits", () => {
    expect(formatNpr(3200, "ne")).toBe("रु. ३,२००");
    expect(formatNpr(1234567, "ne")).toBe("रु. १२,३४,५६७");
  });
});

describe("formatNumber", () => {
  it("swaps in Devanagari digits only for Nepali", () => {
    expect(formatNumber(25, "en")).toBe("25");
    expect(formatNumber(100000, "ne")).toBe("१,००,०००");
  });
});

describe("formatInrApprox", () => {
  it("converts at the given rate and rounds to whole rupees", () => {
    expect(plain(formatInrApprox(3200, 1.6, "en"))).toBe("₹2,000");
    expect(plain(formatInrApprox(1000, 1.6, "en"))).toBe("₹625");
  });
});

describe("slugify", () => {
  it("makes lower-case, hyphenated URL slugs", () => {
    expect(slugify("Basmati Rice 25 kg")).toBe("basmati-rice-25-kg");
    expect(slugify("  Café — Crème  ")).toBe("cafe-creme");
  });

  it("gives an empty slug for Nepali-only names, so the field stays required", () => {
    expect(slugify("मसुरो दाल")).toBe("");
  });

  it("caps the length without leaving a trailing hyphen", () => {
    const slug = slugify("word ".repeat(40));
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("formatQuantity", () => {
  it("writes plain units after the number", () => {
    expect(formatQuantity(5, "kg", "en")).toBe("5 kg");
    expect(formatQuantity(2.5, "metre", "en")).toBe("2.5 metre");
  });
  it("keeps × for pack units that start with a number", () => {
    expect(formatQuantity(2, "25 kg bag", "en")).toBe("2 × 25 kg bag");
    expect(formatQuantity(1, "15 L tin", "en")).toBe("1 × 15 L tin");
  });
  it("uses Nepali digits for the quantity in Nepali", () => {
    expect(formatQuantity(5, "kg", "ne")).toBe("५ kg");
    expect(formatQuantity(12, "25 kg bag", "ne")).toBe("१२ × 25 kg bag");
  });
  it("writes Nepali units, with × for Nepali pack sizes too", () => {
    expect(formatQuantity(5, "केजी", "ne")).toBe("५ केजी");
    expect(formatQuantity(2, "२५ केजी बोरा", "ne")).toBe("२ × २५ केजी बोरा");
  });
});
