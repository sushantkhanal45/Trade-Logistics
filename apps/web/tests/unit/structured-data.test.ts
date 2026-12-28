import { describe, expect, it } from "vitest";
import { breadcrumbJsonLd, businessJsonLd, jsonLdString, productJsonLd } from "@/lib/structured-data";
import type { ProductDetail } from "@/lib/catalog";

const origin = new URL("https://pawantrade.example");
type Node = Record<string, unknown>;
const graph = (data: ReturnType<typeof businessJsonLd>) => data["@graph"] as Node[];
const business = (data: ReturnType<typeof businessJsonLd>) => graph(data).find((n) => n["@type"] === "WholesaleStore")!;
const website = (data: ReturnType<typeof businessJsonLd>) => graph(data).find((n) => n["@type"] === "WebSite")!;

describe("businessJsonLd", () => {
  it("describes the business with absolute URLs and the registered address", () => {
    const data = businessJsonLd({ locale: "en", origin, phone: null, social: {} });
    expect(data["@context"]).toBe("https://schema.org");
    const b = business(data);
    expect(b.name).toBe("Pawan International Trade and Logistics");
    expect(b.url).toBe("https://pawantrade.example/en");
    expect(b.logo).toBe("https://pawantrade.example/brand/logo.png");
    expect(b.address).toEqual({
      "@type": "PostalAddress",
      streetAddress: "Yasodhara Rural Municipality-5",
      addressLocality: "Kapilvastu",
      addressRegion: "Lumbini Province",
      addressCountry: "NP",
    });
  });

  it("uses the Nepali name and address on Nepali pages, with the English name as an alternate", () => {
    const b = business(businessJsonLd({ locale: "ne", origin, phone: null, social: {} }));
    expect(b.name).toBe("पवन इन्टरनेशनल ट्रेड एण्ड लजिस्टिक्स");
    expect(b.alternateName).toContain("Pawan International Trade and Logistics");
    expect((b.address as Node).addressLocality).toBe("कपिलवस्तु");
    expect(b.url).toBe("https://pawantrade.example/ne");
  });

  it("adds the phone and social pages only once they are set", () => {
    const bare = business(businessJsonLd({ locale: "en", origin, phone: null, social: {} }));
    expect(bare).not.toHaveProperty("telephone");
    expect(bare).not.toHaveProperty("sameAs");

    const full = business(
      businessJsonLd({
        locale: "en",
        origin,
        phone: "9779812345678",
        social: { instagram: "https://www.instagram.com/pawan.trade", facebook: "https://www.facebook.com/pawantrade" },
      }),
    );
    expect(full.telephone).toBe("+9779812345678");
    // Platform order, not the order they were given in.
    expect(full.sameAs).toEqual(["https://www.facebook.com/pawantrade", "https://www.instagram.com/pawan.trade"]);
  });

  it("names the website and links it to the business", () => {
    const data = businessJsonLd({ locale: "en", origin, phone: null, social: {} });
    expect(website(data)).toMatchObject({ name: "Pawan International Trade and Logistics", publisher: { "@id": business(data)["@id"] } });
  });
});

describe("jsonLdString", () => {
  it("cannot close the script tag early", () => {
    const out = jsonLdString({ url: "https://x.example/</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out)).toEqual({ url: "https://x.example/</script><script>alert(1)</script>" });
  });
});

const rice: ProductDetail = {
  id: "p1",
  slug: "basmati-rice",
  categorySlug: "grocery",
  categoryIcon: "wheat",
  categoryName: "Grocery",
  name: "Basmati Rice",
  unit: "25 kg bag",
  price: 3200,
  minQty: 2,
  inStock: true,
  realPrice: false,
  cartAllowed: true,
  exportAllowed: false,
  imageUrl: "https://res.cloudinary.com/x/rice-1.jpg",
  description: "Long-grain basmati, aged one year.",
  sharePhoto: { url: "https://res.cloudinary.com/x/rice-1-share.jpg", width: 600, height: 600 },
  photos: [
    { url: "https://res.cloudinary.com/x/rice-1.jpg", width: 1200, height: 1200 },
    { url: "https://res.cloudinary.com/x/rice-2.jpg", width: 1200, height: 900 },
  ],
};
const url = "https://pawantrade.example/en/products/grocery/basmati-rice";

describe("productJsonLd", () => {
  it("gives a product ready to order an NPR offer per selling unit", () => {
    const data = productJsonLd({ product: rice, url, origin, locale: "en" })!;
    expect(data).toMatchObject({
      "@type": "Product",
      name: "Basmati Rice",
      url,
      description: "Long-grain basmati, aged one year.",
      image: ["https://res.cloudinary.com/x/rice-1.jpg", "https://res.cloudinary.com/x/rice-2.jpg"],
      category: "Grocery",
      offers: {
        "@type": "Offer",
        price: 3200,
        priceCurrency: "NPR",
        availability: "https://schema.org/InStock",
        priceSpecification: { unitText: "25 kg bag" },
        eligibleQuantity: { minValue: 2 },
        seller: { name: "Pawan International Trade and Logistics" },
      },
    });
    // The firm resells other makers' goods: no made-up brand.
    expect(data).not.toHaveProperty("brand");
  });

  it("leaves out the minimum order and photos when there are none", () => {
    const data = productJsonLd({ product: { ...rice, minQty: null, photos: [], imageUrl: null }, url, origin, locale: "en" })!;
    expect(data).not.toHaveProperty("image");
    expect(data.offers).not.toHaveProperty("eligibleQuantity");
  });

  it("gives nothing for a product that is not ready to order", () => {
    // No price, out of stock, or quote-only: each turns cartAllowed off.
    expect(productJsonLd({ product: { ...rice, price: null, cartAllowed: false }, url, origin, locale: "en" })).toBeNull();
    expect(productJsonLd({ product: { ...rice, inStock: false, cartAllowed: false }, url, origin, locale: "en" })).toBeNull();
    expect(productJsonLd({ product: { ...rice, cartAllowed: false }, url, origin, locale: "en" })).toBeNull();
  });
});

describe("breadcrumbJsonLd", () => {
  it("lists the trail in order with absolute links, the current page last and unlinked", () => {
    const data = breadcrumbJsonLd(
      [
        { label: "Home", href: "/en" },
        { label: "Products", href: "/en/products" },
        { label: "Grocery", href: "/en/products/grocery" },
        { label: "Basmati Rice" },
      ],
      origin,
    );
    expect(data["@type"]).toBe("BreadcrumbList");
    expect(data.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: "https://pawantrade.example/en" },
      { "@type": "ListItem", position: 2, name: "Products", item: "https://pawantrade.example/en/products" },
      { "@type": "ListItem", position: 3, name: "Grocery", item: "https://pawantrade.example/en/products/grocery" },
      { "@type": "ListItem", position: 4, name: "Basmati Rice" },
    ]);
  });
});
