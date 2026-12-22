import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { isValidObjectId, type Types } from "mongoose";
import { connectDb } from "./db";
import { photoUrl } from "./cloudinary";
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
  /** Estimated price per unit in NPR; null = "Ask for price". */
  price: number | null;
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
  estimatedPricePaisa?: number | null;
  minOrderQty?: number | null;
  inStock: boolean;
  cartBlocked: boolean;
  availableForExport?: boolean;
  images: { publicId: string; width: number; height: number }[];
};

const categoryFields = "slug nameEn nameNe icon cartBlocked";
const productFields =
  "slug categoryId nameEn nameNe unit estimatedPricePaisa minOrderQty inStock cartBlocked availableForExport images";

const localName = (locale: Locale, en: string, ne?: string | null) => (locale === "ne" && ne) || en;

function toSummary(p: ProductRow, c: CategoryRow, locale: Locale): ProductSummary {
  const price = p.estimatedPricePaisa != null ? p.estimatedPricePaisa / 100 : null;
  return {
    id: p._id.toString(),
    slug: p.slug,
    categorySlug: c.slug,
    categoryIcon: c.icon ?? "package",
    name: localName(locale, p.nameEn, p.nameNe),
    unit: p.unit,
    price,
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
  };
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

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function searchProducts(query: string, locale: Locale): Promise<ProductSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);

  const q = query.trim();
  if (!q) return [];
  await connectDb();
  const re = new RegExp(escapeRegex(q), "i");
  const matchingCategories = await CategoryModel.find({
    isPublished: true,
    $or: [{ nameEn: re }, { nameNe: re }],
  }).distinct("_id");
  const rows = await ProductModel.find({
    status: "PUBLISHED",
    $or: [{ nameEn: re }, { nameNe: re }, { categoryId: { $in: matchingCategories } }],
  })
    .sort({ sortOrder: 1 })
    .limit(48)
    .select(productFields)
    .lean<ProductRow[]>();
  return summarize(rows, locale);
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
