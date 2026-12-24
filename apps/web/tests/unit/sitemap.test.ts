import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/seo", () => ({
  siteUrl: "https://shop.example",
  getSitemapCatalog: async () => ({
    categories: [{ slug: "grocery", updatedAt: new Date("2026-12-01") }],
    products: [
      { category: "grocery", slug: "rice", updatedAt: new Date("2026-12-02"), images: ["https://res.cloudinary.com/c/rice.jpg"] },
      { category: "grocery", slug: "dal", updatedAt: new Date("2026-12-03"), images: [] },
    ],
  }),
}));

const { default: sitemap } = await import("@/app/sitemap");

describe("sitemap", () => {
  it("lists a product's photos under both language versions of its page", async () => {
    const entries = await sitemap();
    const rice = entries.filter((e) => e.url.endsWith("/products/grocery/rice"));
    expect(rice.map((e) => e.url)).toEqual(["https://shop.example/en/products/grocery/rice", "https://shop.example/ne/products/grocery/rice"]);
    for (const e of rice) expect(e.images).toEqual(["https://res.cloudinary.com/c/rice.jpg"]);
  });

  it("adds no image list to pages without photos", async () => {
    const entries = await sitemap();
    expect(entries.find((e) => e.url.endsWith("/products/grocery/dal"))).not.toHaveProperty("images");
    expect(entries.find((e) => e.url === "https://shop.example/en")).not.toHaveProperty("images");
  });
});
