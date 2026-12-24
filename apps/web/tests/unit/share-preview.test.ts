import { afterEach, describe, expect, it, vi } from "vitest";
import { productShareText } from "@/lib/share-text";
import { snippet } from "@/lib/seo";
import { photoUrl, sharePhotoUrl, sitemapPhotoUrl } from "@/lib/cloudinary";
import en from "../../src/i18n/dictionaries/en.json" with { type: "json" };
import ne from "../../src/i18n/dictionaries/ne.json" with { type: "json" };

// seo.ts reads the locale from the route; snippet() itself needs neither.
vi.mock("@/i18n/dictionaries", () => ({ getDictionary: async () => en, getLocale: async () => "en" }));
vi.mock("@/lib/db", () => ({ connectDb: async () => {} }));

/** Intl puts a no-break space after "NPR"; compare as plain spaces. */
const plain = (text: string) => text.replace(/\u00a0/g, " ");

const rice = { price: 3200, unit: "25 kg bag", minQty: 2, description: "Long-grain basmati rice in a 25 kg bag." };

describe("productShareText", () => {
  it("leads with the price and minimum order", () => {
    expect(plain(productShareText(rice, "en", en.products))).toBe(
      "NPR 3,200 per 25 kg bag. Minimum order 2 × 25 kg bag. Long-grain basmati rice in a 25 kg bag.",
    );
  });

  it("writes Nepali with Nepali digits and the danda", () => {
    const text = productShareText({ ...rice, description: "लामो दानाको बासमती चामल।" }, "ne", ne.products);
    expect(text).toBe(`रु. ३,२०० ${ne.products.per} 25 kg bag। ${ne.products.minOrder} २ × 25 kg bag। लामो दानाको बासमती चामल।`);
  });

  it("ends an English description on the Nepali page with a full stop, not a danda", () => {
    const text = productShareText({ ...rice, minQty: null }, "ne", ne.products);
    expect(text).toBe(`रु. ३,२०० ${ne.products.per} 25 kg bag। Long-grain basmati rice in a 25 kg bag.`);
  });

  it("says ask for price, and uses the fallback text, when there is neither", () => {
    expect(productShareText({ price: null, unit: "tonne", minQty: null, description: null }, "en", en.products)).toBe(
      `Ask for price. ${en.products.descriptionFallback}`,
    );
  });

  it("stays short enough for a preview once cut", () => {
    const long = { ...rice, description: "word ".repeat(100) };
    const cut = snippet(productShareText(long, "en", en.products));
    expect(cut.length).toBeLessThanOrEqual(160);
    expect(plain(cut).startsWith("NPR 3,200 per 25 kg bag.")).toBe(true);
  });
});

describe("sharePhotoUrl", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("asks Cloudinary for a 600 px square JPEG, not the full upload", () => {
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "demo-cloud");
    vi.stubEnv("CLOUDINARY_API_KEY", "key");
    vi.stubEnv("CLOUDINARY_API_SECRET", "secret");
    const id = "pitl/products/abc123";
    expect(sharePhotoUrl(id)).toBe(
      "https://res.cloudinary.com/demo-cloud/image/upload/ar_1:1,c_fill,g_auto,w_600/f_jpg,q_auto/pitl/products/abc123",
    );
    expect(photoUrl(id)).not.toContain("w_600");
  });

  it("passes demo photo links through", () => {
    const demo = "https://upload.wikimedia.org/wikipedia/commons/0/07/Khyma_and_Basmati_rice.jpg";
    expect(sharePhotoUrl(demo)).toBe(demo);
  });
});

describe("sitemapPhotoUrl", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("lists an uploaded photo as a 1200 px square JPEG (an upload may be HEIC)", () => {
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "demo-cloud");
    vi.stubEnv("CLOUDINARY_API_KEY", "key");
    vi.stubEnv("CLOUDINARY_API_SECRET", "secret");
    expect(sitemapPhotoUrl("pitl/products/abc123")).toBe(
      "https://res.cloudinary.com/demo-cloud/image/upload/ar_1:1,c_fill,g_auto,w_1200/f_jpg,q_auto/pitl/products/abc123",
    );
  });

  it("leaves out demo photos, which aren't the firm's own", () => {
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "demo-cloud");
    vi.stubEnv("CLOUDINARY_API_KEY", "key");
    vi.stubEnv("CLOUDINARY_API_SECRET", "secret");
    expect(sitemapPhotoUrl("https://upload.wikimedia.org/wikipedia/commons/0/07/Khyma_and_Basmati_rice.jpg")).toBeNull();
  });
});
