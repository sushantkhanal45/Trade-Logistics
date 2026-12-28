import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { isValidObjectId, type Types } from "mongoose";
import { connectDb } from "./db";
import { photoUrl, sharePhotoUrl, SHARE_PHOTO_SIZE } from "./cloudinary";
import { rankMatches, searchTerms, termRegex, wordStartRegex } from "./search";
import { CategoryModel, ProductModel } from "@/models";
import type { Locale } from "@/i18n/config";

/** Tag to revalidate whenever the admin changes products, prices or categories. */
export const CATALOG_TAG = "catalog";

export type ProductSummary = {
  id: string;
  slug: string;
  categorySlug: string;
  /** The category's icon, shown when the product has no photo. */
  categoryIcon: string;
  name: string;
  unit: string;
  /** Price per unit in NPR; null = "Ask for price". */
  price: number | null;
  /** The price is the real price (shown as "Price"), not an estimate. */
  realPrice: boolean;
  minQty: number | null;
  inStock: boolean;
  /** PRD FR-12: only priced, in-stock, non-blocked products can go in the cart. */
  cartAllowed: boolean;
  /** FR-19: can be ordered from outside Nepal (still needs cartAllowed). */
  exportAllowed: boolean;
  /** Cover photo (Cloudinary delivery URL), or null for the category placeholder. */
  imageUrl: string | null;
};

export type ProductDetail = ProductSummary & {
  description: string | null;
  categoryName: string;
  /** Every photo in display order; the first is imageUrl. */
  photos: { url: string; width: number; height: number }[];
  /** The cover photo sized for link previews, or null when there is no photo. */
  sharePhoto: { url: string; width: number; height: number } | null;
};

export type CategorySummary = {
  slug: string;
  name: string;
  icon: string;
  productCount: number;
};

type CategoryRow = {
  _id: Types.ObjectId;
  slug: string;
  nameEn: string;
  nameNe?: string | null;
  icon?: string | null;
  cartBlocked: boolean;
};

type ProductRow = {
  _id: Types.ObjectId;
  slug: string;
  categoryId: Types.ObjectId;
  nameEn: string;
  nameNe?: string | null;
  descriptionEn?: string | null;
  descriptionNe?: string | null;
  unit: string;
  unitNe?: string | null;
  estimatedPricePaisa?: number | null;
  realPrice?: boolean;
  minOrderQty?: number | null;
  inStock: boolean;
  cartBlocked: boolean;
  availableForExport?: boolean;
  images: { publicId: string; width: number; height: number }[];
};

const categoryFields = "slug nameEn nameNe icon cartBlocked";
const productFields =
  "slug categoryId nameEn nameNe unit unitNe estimatedPricePaisa realPrice minOrderQty inStock cartBlocked availableForExport images";

const localName = (locale: Locale, en: string, ne?: string | null) => (locale === "ne" && ne) || en;

function toSummary(p: ProductRow, c: CategoryRow, locale: Locale): ProductSummary {
  const price = p.estimatedPricePaisa != null ? p.estimatedPricePaisa / 100 : null;
  return {
    id: p._id.toString(),
    slug: p.slug,
    categorySlug: c.slug,
    categoryIcon: c.icon ?? "package",
    name: localName(locale, p.nameEn, p.nameNe),
    unit: localName(locale, p.unit, p.unitNe),
    price,
    realPrice: price !== null && Boolean(p.realPrice),
    minQty: p.minOrderQty ?? null,
    inStock: p.inStock,
    cartAllowed: price !== null && p.inStock && !p.cartBlocked && !c.cartBlocked,
    exportAllowed: Boolean(p.availableForExport),
    imageUrl: p.images[0] ? photoUrl(p.images[0].publicId) : null,
  };
}

/** Summaries for products, dropping any whose category is missing or unpublished. */
async function summarize(products: ProductRow[], locale: Locale): Promise<ProductSummary[]> {
  const ids = [...new Set(products.map((p) => p.categoryId.toString()))];
  const categories = await CategoryModel.find({ _id: { $in: ids }, isPublished: true })
    .select(categoryFields)
    .lean<CategoryRow[]>();
  const byId = new Map(categories.map((c) => [c._id.toString(), c]));
  return products.flatMap((p) => {
    const c = byId.get(p.categoryId.toString());
    return c ? [toSummary(p, c, locale)] : [];
  });
}

export async function getCategories(locale: Locale): Promise<CategorySummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  await connectDb();
  const [rows, counts] = await Promise.all([
    CategoryModel.find({ isPublished: true }).sort({ sortOrder: 1 }).select(categoryFields).lean<CategoryRow[]>(),
    ProductModel.aggregate<{ _id: Types.ObjectId; n: number }>([
      { $match: { status: "PUBLISHED" } },
      { $group: { _id: "$categoryId", n: { $sum: 1 } } },
    ]),
  ]);
  const countById = new Map(counts.map((c) => [c._id.toString(), c.n]));
  return rows.map((c) => ({
    slug: c.slug,
    name: localName(locale, c.nameEn, c.nameNe),
    icon: c.icon ?? "package",
    productCount: countById.get(c._id.toString()) ?? 0,
  }));
}

/** 24 fills the grid evenly at 2, 3 and 4 columns. */
export const CATEGORY_PAGE_SIZE = 24;

export type CategoryPage = {
  name: string;
  products: ProductSummary[];
  total: number;
  page: number;
  pageCount: number;
};

/**
 * One page of a category. Each (category, locale, page) is cached separately.
 * A page past the end returns an empty list with the real pageCount, so the
 * caller can 404 it.
 */
export async function getCategoryProducts(
  categorySlug: string,
  locale: Locale,
  page = 1,
): Promise<CategoryPage | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  await connectDb();
  const category = await CategoryModel.findOne({ slug: categorySlug, isPublished: true })
    .select(categoryFields)
    .lean<CategoryRow>();
  if (!category) return null;

  const filter = { categoryId: category._id, status: "PUBLISHED" as const };
  const [total, products] = await Promise.all([
    ProductModel.countDocuments(filter),
    ProductModel.find(filter)
      // _id breaks ties so equal sortOrders never repeat or skip across pages.
      .sort({ sortOrder: 1, _id: 1 })
      .skip((page - 1) * CATEGORY_PAGE_SIZE)
      .limit(CATEGORY_PAGE_SIZE)
      .select(productFields)
      .lean<ProductRow[]>(),
  ]);

  return {
    name: localName(locale, category.nameEn, category.nameNe),
    products: products.map((p) => toSummary(p, category, locale)),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / CATEGORY_PAGE_SIZE)),
  };
}

export async function getProduct(
  categorySlug: string,
  slug: string,
  locale: Locale,
): Promise<ProductDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  await connectDb();
  const category = await CategoryModel.findOne({ slug: categorySlug, isPublished: true })
    .select(categoryFields)
    .lean<CategoryRow>();
  if (!category) return null;
  const p = await ProductModel.findOne({ slug, categoryId: category._id, status: "PUBLISHED" })
    .select(`${productFields} descriptionEn descriptionNe`)
    .lean<ProductRow>();
  if (!p) return null;
  return {
    ...toSummary(p, category, locale),
    description: (locale === "ne" && p.descriptionNe) || p.descriptionEn || null,
    categoryName: localName(locale, category.nameEn, category.nameNe),
    photos: p.images.flatMap(({ publicId, width, height }) => {
      const url = photoUrl(publicId);
      return url ? [{ url, width, height }] : [];
    }),
    sharePhoto: sharePhoto(p.images[0]),
  };
}

function sharePhoto(cover: { publicId: string; width: number; height: number } | undefined) {
  if (!cover) return null;
  const url = sharePhotoUrl(cover.publicId);
  if (!url) return null;
  // Demo photos are served as they are, so they keep their own size.
  const square = url.startsWith("https://res.cloudinary.com/");
  return square
    ? { url, width: SHARE_PHOTO_SIZE, height: SHARE_PHOTO_SIZE }
    : { url, width: cover.width, height: cover.height };
}

/** Every published category as route params for prerendering. */
export async function getCategoryParams(): Promise<{ category: string }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  await connectDb();
  const rows = await CategoryModel.find({ isPublished: true }).select("slug").lean<Pick<CategoryRow, "slug">[]>();
  return rows.map((r) => ({ category: r.slug }));
}

/** Every published product as route params for prerendering. */
export async function getProductParams(): Promise<{ category: string; slug: string }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  await connectDb();
  const categories = await CategoryModel.find({ isPublished: true }).select("slug").lean<CategoryRow[]>();
  const slugById = new Map(categories.map((c) => [c._id.toString(), c.slug]));
  const rows = await ProductModel.find({ categoryId: { $in: [...slugById.keys()] }, status: "PUBLISHED" })
    .select("slug categoryId")
    .lean<Pick<ProductRow, "slug" | "categoryId">[]>();
  return rows.map((r) => ({ category: slugById.get(r.categoryId.toString())!, slug: r.slug }));
}

/** Products read per search before ranking; well above what one page shows. */
const SEARCH_POOL = 400;
const SEARCH_RESULTS = 48;

/**
 * Catalogue search, word by word: "rice basmati", "steel bar" and "onions" all find what
 * they mean. Each word may be in the name, the category or the description, in English or
 * Nepali; products with every word come first, then the closest matches (see rankMatches).
 */
export async function searchProducts(query: string, locale: Locale): Promise<ProductSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);

  const terms = searchTerms(query);
  if (terms.length === 0) return [];
  await connectDb();

  const categories = await CategoryModel.find({ isPublished: true }).select(categoryFields).lean<CategoryRow[]>();
  const categoryById = new Map(categories.map((c) => [c._id.toString(), c]));
  const regexes = terms.map(termRegex);
  const categoryHits = categories
    .filter((c) => regexes.some((re) => re.test(c.nameEn) || (c.nameNe != null && re.test(c.nameNe))))
    .map((c) => c._id);

  const rows = await ProductModel.find({
    status: "PUBLISHED",
    categoryId: { $in: [...categoryById.values()].map((c) => c._id) },
    $or: [
      ...regexes.flatMap((re) => [
        { nameEn: re },
        { nameNe: re },
        { descriptionEn: re },
        { descriptionNe: re },
      ]),
      { categoryId: { $in: categoryHits } },
    ],
  })
    .sort({ sortOrder: 1, _id: 1 })
    .limit(SEARCH_POOL)
    .select(`${productFields} descriptionEn descriptionNe`)
    .lean<ProductRow[]>();

  const ranked = rankMatches(rows, terms, (p) => {
    const c = categoryById.get(p.categoryId.toString());
    return {
      name: [p.nameEn, p.nameNe].filter(Boolean).join(" "),
      category: c ? [c.nameEn, c.nameNe].filter(Boolean).join(" ") : "",
      description: [p.descriptionEn, p.descriptionNe].filter(Boolean).join(" "),
    };
  });
  return ranked.slice(0, SEARCH_RESULTS).flatMap(({ item }) => {
    const c = categoryById.get(item.categoryId.toString());
    return c ? [toSummary(item, c, locale)] : [];
  });
}

export type SearchSuggestions = {
  /** Fuller searches to try, built from words in matching product and category names. */
  searches: string[];
  categories: { slug: string; name: string }[];
  products: ProductSummary[];
};

const SUGGEST_LIMIT = { searches: 4, categories: 3, products: 5 } as const;

/** Splits a name into lower-case words, keeping decimals and sizes ("2.5", "600×600"). */
const nameWords = (name: string) =>
  name
    .toLowerCase()
    .split(/[\s,;:/\\|()[\]{}"'+&!?-]+/)
    .filter(Boolean);

/**
 * What to show under the search box while someone types. The last word is treated as
 * unfinished: "bas" offers "basmati" and "basmati rice"; earlier words are kept as typed.
 */
export async function suggestSearch(query: string, locale: Locale): Promise<SearchSuggestions> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);

  const typed = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (typed.length < 2) return { searches: [], categories: [], products: [] };

  const [products, categories] = await Promise.all([searchProducts(typed, locale), getCategories(locale)]);

  const words = typed.split(" ");
  const partial = words[words.length - 1];
  const lead = words.slice(0, -1).join(" ");
  const searches = new Set<string>();
  // Complete only from names that already contain the earlier words: "led b" → "led bulb".
  const leadRegexes = searchTerms(lead).map(wordStartRegex);
  const names = [...products.map((p) => p.name), ...categories.map((c) => c.name)].filter((n) =>
    leadRegexes.every((re) => re.test(n)),
  );
  for (const name of names) {
    const w = nameWords(name);
    w.forEach((word, i) => {
      if (!word.startsWith(partial)) return;
      for (const phrase of [word, w[i + 1] ? `${word} ${w[i + 1]}` : null]) {
        const full = phrase && (lead ? `${lead} ${phrase}` : phrase);
        if (full && full !== typed) searches.add(full);
      }
    });
    if (searches.size >= SUGGEST_LIMIT.searches) break;
  }

  // Categories named like the search first, then those of the best products.
  const regexes = searchTerms(typed).map(wordStartRegex);
  const productCategories = new Set(products.map((p) => p.categorySlug));
  const ranked = [
    ...categories.filter((c) => regexes.some((re) => re.test(c.name))),
    ...categories.filter((c) => productCategories.has(c.slug)),
  ];
  const seen = new Set<string>();
  const categoryHits = ranked.filter((c) => !seen.has(c.slug) && seen.add(c.slug) && c.productCount > 0);

  return {
    searches: [...searches].slice(0, SUGGEST_LIMIT.searches),
    categories: categoryHits.slice(0, SUGGEST_LIMIT.categories).map(({ slug, name }) => ({ slug, name })),
    products: products.slice(0, SUGGEST_LIMIT.products),
  };
}

/** Live (uncached) prices for the cart and checkout: never trust stale data there. */
export async function getProductsByIds(ids: string[], locale: Locale): Promise<ProductSummary[]> {
  const valid = ids.filter((id) => isValidObjectId(id));
  if (valid.length === 0) return [];
  await connectDb();
  const rows = await ProductModel.find({ _id: { $in: valid }, status: "PUBLISHED" })
    .select(productFields)
    .lean<ProductRow[]>();
  return summarize(rows, locale);
}
