import "server-only";
import { isValidObjectId, type Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { CategoryModel, ProductModel } from "@/models";
import type { CategoryIconName } from "@/models/enums";

// Categories as the admin sees them. Never cached; each export checks the session.

export type CategoryRow = {
  id: string;
  slug: string;
  nameEn: string;
  nameNe: string | null;
  icon: CategoryIconName;
  isPublished: boolean;
  cartBlocked: boolean;
  sortOrder: number;
  products: { total: number; published: number };
};

export type CategoryEditData = Omit<CategoryRow, "products"> & { productCount: number };

/** Product counts per category id: all products, and published ones. */
async function productCounts(match: Record<string, unknown> = {}) {
  const rows = await ProductModel.aggregate<{ _id: Types.ObjectId; total: number; published: number }>([
    { $match: match },
    {
      $group: {
        _id: "$categoryId",
        total: { $sum: 1 },
        published: { $sum: { $cond: [{ $eq: ["$status", "PUBLISHED"] }, 1, 0] } },
      },
    },
  ]);
  return new Map(rows.map((r) => [r._id.toString(), { total: r.total, published: r.published }]));
}

type Doc = {
  _id: Types.ObjectId;
  slug: string;
  nameEn: string;
  nameNe?: string | null;
  icon?: CategoryIconName | null;
  isPublished: boolean;
  cartBlocked: boolean;
  sortOrder: number;
};

const toRow = (c: Doc) => ({
  id: c._id.toString(),
  slug: c.slug,
  nameEn: c.nameEn,
  nameNe: c.nameNe ?? null,
  icon: c.icon ?? "package",
  isPublished: c.isPublished,
  cartBlocked: c.cartBlocked,
  sortOrder: c.sortOrder,
});

/** Every category in display order. A business has tens, not thousands, so no paging. */
export async function listCategories(): Promise<CategoryRow[]> {
  await requireAdmin();
  await connectDb();
  const [categories, counts] = await Promise.all([
    CategoryModel.find().sort({ sortOrder: 1, nameEn: 1 }).lean<Doc[]>(),
    productCounts(),
  ]);
  return categories.map((c) => ({ ...toRow(c), products: counts.get(c._id.toString()) ?? { total: 0, published: 0 } }));
}

export async function getCategoryForEdit(id: string): Promise<CategoryEditData | null> {
  await requireAdmin();
  if (!isValidObjectId(id)) return null;
  await connectDb();
  const c = await CategoryModel.findById(id).lean<Doc>();
  if (!c) return null;
  return { ...toRow(c), productCount: await ProductModel.countDocuments({ categoryId: c._id }) };
}
