import { locales, type Locale } from "@/i18n/config";
import { site } from "@/config/site";
import { socialList, type SocialLinks } from "./social";
import type { ProductDetail } from "./catalog";

/*
 * Structured data (schema.org JSON-LD) for search engines: who the business is, where it
 * is, how to reach it, and the site's name in both languages. Google uses it for the
 * business panel and the site name shown in results.
 *
 * Only facts the client has confirmed go in. The map pin, opening hours and PAN are still
 * open in the PRD, so they are left out rather than guessed.
 */

type Input = {
  locale: Locale;
  /** The live origin (siteUrl), so every URL is absolute. */
  origin: URL;
  /** Digits with the country code, from Admin → Settings; null until set. */
  phone: string | null;
  social: SocialLinks;
};

const abs = (path: string, origin: URL) => new URL(path, origin).toString();

export function businessJsonLd({ locale, origin, phone, social }: Input) {
  const home = abs(`/${locale}`, origin);
  const other = locales.filter((l) => l !== locale);
  const sameAs = socialList(social).map((s) => s.url);

  const business = {
    // A wholesale and retail trading firm with a registered office: a kind of LocalBusiness.
    "@type": "WholesaleStore",
    "@id": abs("/#business", origin),
    name: site.name[locale],
    alternateName: [...other.map((l) => site.name[l]), site.shortName],
    url: home,
    logo: abs("/brand/logo.png", origin),
    image: abs(`/og/${locale}.png`, origin),
    address: {
      "@type": "PostalAddress",
      streetAddress: site.address.street[locale],
      addressLocality: site.address.locality[locale],
      addressRegion: site.address.region[locale],
      addressCountry: site.address.country,
    },
    ...(phone && { telephone: `+${phone}` }),
    ...(site.email && { email: site.email }),
    ...(sameAs.length > 0 && { sameAs }),
  };

  const website = {
    "@type": "WebSite",
    "@id": abs("/#website", origin),
    name: site.name[locale],
    alternateName: site.shortName,
    url: home,
    inLanguage: locale === "ne" ? "ne-NP" : "en",
    publisher: { "@id": business["@id"] },
  };

  return { "@context": "https://schema.org", "@graph": [business, website] };
}

/**
 * A product page for Google: name, photos, description, category, and an offer.
 *
 * Prices on the site are estimates, and Google expects an offer price the business stands
 * behind. So the offer (price in NPR, in stock) is given only for products ready to order
 * from the cart; a quote-only, unpriced or out-of-stock product gets no product data at
 * all, which Google treats as "no product result" rather than an error.
 */
export function productJsonLd({ product, url, origin, locale }: { product: ProductDetail; url: string; origin: URL; locale: Locale }) {
  if (!product.cartAllowed || product.price === null) return null;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    url,
    ...(product.description && { description: product.description }),
    ...(product.photos.length > 0 && { image: product.photos.map((p) => p.url) }),
    category: product.categoryName,
    // No brand: the firm trades other makers' goods, and the catalogue does not record the maker.
    offers: {
      "@type": "Offer",
      url,
      price: product.price,
      priceCurrency: "NPR",
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      // Price per selling unit ("25 kg bag", "kg"), and the smallest order if there is one.
      priceSpecification: { "@type": "UnitPriceSpecification", price: product.price, priceCurrency: "NPR", unitText: product.unit },
      ...(product.minQty && { eligibleQuantity: { "@type": "QuantitativeValue", minValue: product.minQty, unitText: product.unit } }),
      seller: { "@type": "Organization", "@id": abs("/#business", origin), name: site.name[locale] },
    },
  };
}

/**
 * The breadcrumb trail for Google, which shows it in place of the plain URL. The last
 * item is the page itself and has no link, as schema.org allows.
 */
export function breadcrumbJsonLd(items: { label: string; href?: string }[], origin: URL) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.label,
      ...(item.href && { item: abs(item.href, origin) }),
    })),
  };
}

/**
 * The JSON for a <script type="application/ld+json">. "<" is escaped so no value (a
 * social link, say) can close the script tag early.
 */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
