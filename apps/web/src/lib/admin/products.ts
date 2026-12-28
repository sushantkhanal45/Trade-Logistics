import "server-only";
import { isValidObjectId, type Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { photoUrl } from "@/lib/cloudinary";
import { searchTerms, termRegex } from "@/lib/search";
import type { ProductPhoto } from "@/lib/product-photos";
import { DEMO_PRODUCT_SLUGS } from "@/lib/demo-products";
import { PRICE_TABLE_LIMIT, type PriceRow } from "./price-table";
import { AdminUserModel, CategoryModel, InquiryModel, PriceChangeModel, ProductModel, PRODUCT_STATUSES } from "@/models";

// Admin reads are never cached: staff must see what is in the database right now.
// Each export checks the session itself, so it is safe wherever it is called from.

export type CategoryOption = { id: string; name: string; cartBlocked: boolean; isPublished: boolean };

export type ProductRow = {
  id: string;
  nameEn: string;
  nameNe: string | null;
  slug: string;
  categoryName: string;
  categorySlug: string;
  unit: string;
  pricePaisa: number | null;
  inStock: boolean;
  status: (typeof PRODUCT_STATUSES)[number];
  updatedAt: string;
  /** Cover photo, if any. */
  thumbUrl: string | null;
};

export type ProductFilters = { q?: string; category?: string; status?: string; price?: string; stock?: string };

export type ProductEditData = {
  id: string;
  nameEn: string;
  nameNe: string;
  slug: string;
  categoryId: string;
  unit: string;
  unitNe: string;
  descriptionEn: string;
  descriptionNe: string;
  pricePaisa: number | null;
  realPrice: boolean;
  minOrderQty: number | null;
  inStock: boolean;
  cartBlocked: boolean;
  availableForExport: boolean;
  status: (typeof PRODUCT_STATUSES)[number];
  sortOrder: number;
  /** Public path when the product and its category are published, else null. */
  publicPath: string | null;
  /** In display order. url is null only if Cloudinary is not configured. */
  photos: (ProductPhoto & { url: string | null })[];
};

export type PriceHistoryEntry = {
  id: string;
  oldPricePaisa: number | null;
  newPricePaisa: number | null;
  changedBy: string;
  changedAt: string;
};

export async function getCategoryOptions(): Promise<CategoryOption[]> {
  await requireAdmin();
  await connectDb();
  const rows = await CategoryModel.find().sort({ sortOrder: 1, nameEn: 1 }).select("nameEn cartBlocked isPublished").lean();
  return rows.map((c) => ({ id: c._id.toString(), name: c.nameEn, cartBlocked: c.cartBlocked, isPublished: c.isPublished }));
}

/** Every word of the search in the English or Nepali name or the URL name, in any order. */
export function productTextQuery(q: string | undefined): Record<string, unknown> {
  const terms = searchTerms(q ?? "");
  if (terms.length === 0) return {};
  return {
    $and: terms.map((t) => {
      const re = termRegex(t);
      return { $or: [{ nameEn: re }, { nameNe: re }, { slug: re }] };
    }),
  };
}

export type ProductPage = { rows: ProductRow[]; total: number; page: number; pageCount: number };

/** One page of products, newest edits first. _id breaks ties so pages never overlap. */
export async function listProducts(filters: ProductFilters, requestedPage: number, pageSize: number): Promise<ProductPage> {
  await requireAdmin();
  await connectDb();

  const query: Record<string, unknown> = {};
  Object.assign(query, productTextQuery(filters.q));
  if (filters.category && isValidObjectId(filters.category)) query.categoryId = filters.category;
  if (filters.status && (PRODUCT_STATUSES as readonly string[]).includes(filters.status)) {
    query.status = filters.status;
  }
  if (filters.price === "none") query.estimatedPricePaisa = null;
  if (filters.stock === "out") query.inStock = false;

  const total = await ProductModel.countDocuments(query);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, Math.floor(requestedPage) || 1), pageCount);

  const [products, categories] = await Promise.all([
    ProductModel.find(query)
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .select({ nameEn: 1, nameNe: 1, slug: 1, categoryId: 1, unit: 1, estimatedPricePaisa: 1, inStock: 1, status: 1, updatedAt: 1, images: { $slice: 1 } })
      .lean(),
    CategoryModel.find().select("nameEn slug").lean(),
  ]);
  const categoryById = new Map(categories.map((c) => [c._id.toString(), c]));

  const rows = products.map((p) => {
    const c = categoryById.get(p.categoryId.toString());
    return {
      id: p._id.toString(),
      nameEn: p.nameEn,
      nameNe: p.nameNe ?? null,
      slug: p.slug,
      categoryName: c?.nameEn ?? "—",
      categorySlug: c?.slug ?? "",
      unit: p.unit,
      pricePaisa: p.estimatedPricePaisa ?? null,
      inStock: p.inStock,
      status: p.status,
      updatedAt: p.updatedAt.toISOString(),
      thumbUrl: p.images[0] ? photoUrl(p.images[0].publicId) : null,
    };
  });
  return { rows, total, page, pageCount };
}

export type PriceTable = { rows: PriceRow[]; total: number };

/**
 * Products for the quick price table, drafts included (prices can be ready before a product
 * goes live), in the shop's order: by category, then each product's display order. At most
 * PRICE_TABLE_LIMIT rows; `total` says how many matched.
 */
export async function getPriceTable(filters: Pick<ProductFilters, "q" | "category">): Promise<PriceTable> {
  await requireAdmin();
  await connectDb();

  const query: Record<string, unknown> = productTextQuery(filters.q);
  if (filters.category && isValidObjectId(filters.category)) query.categoryId = filters.category;

  const [products, categories] = await Promise.all([
    ProductModel.find(query)
      .select("nameEn nameNe unit categoryId status estimatedPricePaisa minOrderQty inStock sortOrder")
      .lean(),
    CategoryModel.find().sort({ sortOrder: 1, nameEn: 1 }).select("nameEn").lean(),
  ]);
  const place = new Map(categories.map((c, i) => [c._id.toString(), { i, name: c.nameEn }]));
  const at = (id: Types.ObjectId) => place.get(id.toString())?.i ?? categories.length;

  const rows = products
    .sort((a, b) => at(a.categoryId) - at(b.categoryId) || a.sortOrder - b.sortOrder || a.nameEn.localeCompare(b.nameEn))
    .slice(0, PRICE_TABLE_LIMIT)
    .map((p) => ({
      id: p._id.toString(),
      nameEn: p.nameEn,
      nameNe: p.nameNe ?? null,
      unit: p.unit,
      categoryName: place.get(p.categoryId.toString())?.name ?? "No category",
      status: p.status,
      pricePaisa: p.estimatedPricePaisa ?? null,
      minOrderQty: p.minOrderQty ?? null,
      inStock: p.inStock,
    }));
  return { rows, total: products.length };
}

export async function getProductForEdit(id: string): Promise<ProductEditData | null> {
  await requireAdmin();
  if (!isValidObjectId(id)) return null;
  await connectDb();
  const p = await ProductModel.findById(id).lean();
  if (!p) return null;
  const category = await CategoryModel.findById(p.categoryId).select("slug isPublished").lean();
  return {
    id: p._id.toString(),
    nameEn: p.nameEn,
    nameNe: p.nameNe ?? "",
    slug: p.slug,
    categoryId: p.categoryId.toString(),
    unit: p.unit,
    unitNe: p.unitNe ?? "",
    descriptionEn: p.descriptionEn ?? "",
    descriptionNe: p.descriptionNe ?? "",
    pricePaisa: p.estimatedPricePaisa ?? null,
    realPrice: Boolean(p.realPrice),
    minOrderQty: p.minOrderQty ?? null,
    inStock: p.inStock,
    cartBlocked: p.cartBlocked,
    availableForExport: p.availableForExport,
    status: p.status,
    sortOrder: p.sortOrder,
    publicPath:
      p.status === "PUBLISHED" && category?.isPublished ? `/en/products/${category.slug}/${p.slug}` : null,
    photos: p.images.map(({ publicId, width, height }) => ({ publicId, width, height, url: photoUrl(publicId) })),
  };
}

export async function getPriceHistory(productId: string, limit = 20): Promise<PriceHistoryEntry[]> {
  await requireAdmin();
  if (!isValidObjectId(productId)) return [];
  await connectDb();
  const rows = await PriceChangeModel.find({ productId }).sort({ changedAt: -1 }).limit(limit).lean();
  const names = new Map(
    (
      await AdminUserModel.find({ _id: { $in: rows.map((r) => r.changedById) } })
        .select("name")
        .lean<{ _id: Types.ObjectId; name: string }[]>()
    ).map((u) => [u._id.toString(), u.name]),
  );
  return rows.map((r) => ({
    id: r._id.toString(),
    oldPricePaisa: r.oldPricePaisa ?? null,
    newPricePaisa: r.newPricePaisa ?? null,
    changedBy: names.get(r.changedById.toString()) ?? "Unknown",
    changedAt: r.changedAt.toISOString(),
  }));
}

export async function getDashboardCounts() {
  await requireAdmin();
  await connectDb();
  const [published, drafts, unpriced, outOfStock, newInquiries] = await Promise.all([
    ProductModel.countDocuments({ status: "PUBLISHED" }),
    ProductModel.countDocuments({ status: "DRAFT" }),
    ProductModel.countDocuments({ status: "PUBLISHED", estimatedPricePaisa: null }),
    ProductModel.countDocuments({ status: "PUBLISHED", inStock: false }),
    InquiryModel.countDocuments({ status: "NEW" }),
  ]);
  return { published, drafts, unpriced, outOfStock, newInquiries };
}

/** Products saved as drafts, for the Drafts tab. */
export async function countDrafts(): Promise<number> {
  await requireAdmin();
  await connectDb();
  return ProductModel.countDocuments({ status: "DRAFT" });
}

/** Which of these product ids still exist, so order items only link to live products. */
export async function existingProductIds(ids: (Types.ObjectId | null | undefined)[]): Promise<Set<string>> {
  const wanted = ids.filter((id): id is Types.ObjectId => Boolean(id));
  if (wanted.length === 0) return new Set();
  const rows = await ProductModel.find({ _id: { $in: wanted } }).select("_id").lean();
  return new Set(rows.map((r) => r._id.toString()));
}

export type DemoProductsInfo = { count: number; names: string[] };

/** Demo products from the seed that are still in the catalogue. */
export async function getDemoProducts(): Promise<DemoProductsInfo> {
  await requireAdmin();
  await connectDb();
  const rows = await ProductModel.find({ slug: { $in: DEMO_PRODUCT_SLUGS } }).sort({ nameEn: 1 }).select("nameEn").lean();
  return { count: rows.length, names: rows.map((r) => r.nameEn) };
}
