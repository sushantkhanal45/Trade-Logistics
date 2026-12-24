import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { getSitemapCatalog, siteUrl } from "@/lib/seo";

/** Public pages without data behind them. Cart, checkout, order and admin pages stay out. */
const STATIC_PATHS = ["", "/products", "/import-export", "/about", "/contact", "/delivery", "/legal/privacy", "/legal/terms"];

/**
 * One entry per page, listing both language versions so search engines pair them,
 * and the page's product photos so Google Images finds them.
 */
function entry(path: string, lastModified?: Date, images?: string[]): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(locales.map((l) => [l, new URL(`/${l}${path}`, siteUrl).href]));
  return locales.map((l) => ({
    url: new URL(`/${l}${path}`, siteUrl).href,
    lastModified,
    alternates: { languages },
    ...(images?.length && { images }),
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { categories, products } = await getSitemapCatalog();
  return [
    ...STATIC_PATHS.flatMap((p) => entry(p)),
    ...categories.flatMap((c) => entry(`/products/${c.slug}`, c.updatedAt)),
    ...products.flatMap((p) => entry(`/products/${p.category}/${p.slug}`, p.updatedAt, p.images)),
  ];
}
