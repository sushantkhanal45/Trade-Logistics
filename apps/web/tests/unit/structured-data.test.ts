import { describe, expect, it } from "vitest";
import { businessJsonLd, jsonLdString } from "@/lib/structured-data";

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
