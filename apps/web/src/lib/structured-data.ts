import { locales, type Locale } from "@/i18n/config";
import { site } from "@/config/site";
import { socialList, type SocialLinks } from "./social";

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
 * The JSON for a <script type="application/ld+json">. "<" is escaped so no value (a
 * social link, say) can close the script tag early.
 */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
