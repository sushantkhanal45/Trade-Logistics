import "server-only";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import type { Types } from "mongoose";
import { connectDb } from "./db";
import { sitemapPhotoUrl } from "./cloudinary";
import { CATALOG_TAG } from "./catalog";
import { CategoryModel, ProductModel } from "@/models";
import { defaultLocale, locales, type Locale } from "@/i18n/config";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { site } from "@/config/site";

export { siteUrl } from "./site-url";

const ogLocale: Record<Locale, string> = { en: "en_US", ne: "ne_NP" };

/** `/en/products` and `/ne/products` for a locale-free path such as `/products` ("" for home). */
function languageUrls(path: string) {
  return {
    ...Object.fromEntries(locales.map((l) => [l, `/${l}${path}`])),
    "x-default": `/${defaultLocale}${path}`,
  };
}

type PageMeta = {
  /** Path without the locale prefix: "" for home, "/products", "/products/grocery". */
  path: string;
  title?: string;
  description?: string;
  /** Absolute image URL, e.g. a product photo. Without one, the section's generated card is used. */
  image?: { url: string; width?: number; height?: number; alt?: string };
};

/**
 * Metadata for an indexable public page: canonical URL, English/Nepali
 * alternates (hreflang) and the share preview. Every public page uses it, so
 * each language version points at the other one, not at the home page.
 */
export async function pageMetadata({ path, title, description, image }: PageMeta): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary();
  const name = site.name[locale];
  const desc = description ?? dict.meta.description;
  return {
    // Left out when there is none (the home page), so the layout's default title applies;
    // an explicit `title: undefined` would remove the <title> altogether.
    ...(title && { title }),
    description: desc,
    alternates: { canonical: `/${locale}${path}`, languages: languageUrls(path) },
    openGraph: {
      type: "website",
      siteName: name,
      locale: ogLocale[locale],
      alternateLocale: locales.filter((l) => l !== locale).map((l) => ogLocale[l]),
      url: `/${locale}${path}`,
      title: title ? `${title} | ${name}` : name,
      description: desc,
      // A product photo when there is one, otherwise the site card for this language
      // (public/og, built by `npm run og:cards`).
      images: [image ?? { url: `/og/${locale}.png`, width: 1200, height: 630, alt: name }],
    },
    twitter: { card: "summary_large_image" },
  };
}

/**
 * A description short enough for a search result (about 160 characters),
 * cut at a word boundary. Works for Nepali too, which also separates words with spaces.
 */
export function snippet(text: string, max = 160): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–]+$/, "")}…`;
}

/** For private or transactional pages: kept out of search results and link previews. */
export const privatePage = { robots: { index: false, follow: false } } satisfies Metadata;

export type SitemapProduct = { category: string; slug: string; updatedAt: Date; images: string[] };
export type SitemapCategory = { slug: string; updatedAt: Date };

/** Published categories and products for the sitemap; refreshed whenever the catalog changes. */
export async function getSitemapCatalog(): Promise<{ categories: SitemapCategory[]; products: SitemapProduct[] }> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  await connectDb();
  const categories = await CategoryModel.find({ isPublished: true })
    .sort({ sortOrder: 1 })
    .select("slug updatedAt")
    .lean<{ _id: Types.ObjectId; slug: string; updatedAt: Date }[]>();
  const slugById = new Map(categories.map((c) => [c._id.toString(), c.slug]));
  const products = await ProductModel.find({ categoryId: { $in: categories.map((c) => c._id) }, status: "PUBLISHED" })
    .select("slug categoryId updatedAt images")
    .lean<{ slug: string; categoryId: Types.ObjectId; updatedAt: Date; images?: { publicId: string }[] }[]>();

  return {
    categories: categories.map((c) => ({ slug: c.slug, updatedAt: c.updatedAt })),
    products: products.map((p) => ({
      category: slugById.get(p.categoryId.toString())!,
      slug: p.slug,
      updatedAt: p.updatedAt,
      images: (p.images ?? []).flatMap(({ publicId }) => sitemapPhotoUrl(publicId) ?? []),
    })),
  };
}

