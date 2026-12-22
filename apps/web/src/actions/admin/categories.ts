"use server";

import mongoose, { isValidObjectId } from "mongoose";
import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { CATALOG_TAG } from "@/lib/catalog";
import { categorySchema, type CategoryField } from "@/lib/validation/category";
import { AuditLogModel, CategoryModel, ProductModel } from "@/models";

export type CategoryFormState =
  | { status: "idle" }
  | { status: "saved"; at: number }
  | { status: "invalid"; errors: Partial<Record<CategoryField, string>> }
  | { status: "error"; message: string };

export type DeleteCategoryState = { status: "idle" } | { status: "error"; message: string };

const isDuplicateKey = (err: unknown) =>
  typeof err === "object" && err !== null && "code" in err && (err as { code: unknown }).code === 11000;

/** Creates a category (categoryId null) or updates one, with an audit entry in the same transaction. */
export async function saveCategory(
  categoryId: string | null,
  _prev: CategoryFormState,
  formData: FormData,
): Promise<CategoryFormState> {
  const admin = await requireAdmin();

  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const errors: Partial<Record<CategoryField, string>> = {};
    for (const issue of parsed.error.issues) errors[issue.path[0] as CategoryField] ??= issue.message;
    return { status: "invalid", errors };
  }
  const doc = parsed.data;
  if (categoryId !== null && !isValidObjectId(categoryId)) {
    return { status: "error", message: "This category no longer exists." };
  }

  let createdId: string | null = null;
  try {
    await connectDb();
    const outcome = await mongoose.connection.transaction(async (session) => {
      createdId = null; // the callback is retried on transient errors
      let id: string;
      let data: Record<string, unknown> | undefined;
      if (categoryId) {
        const before = await CategoryModel.findById(categoryId).select("slug").session(session).lean();
        if (!before) return "missing" as const;
        await CategoryModel.updateOne({ _id: categoryId }, { $set: doc }, { session, runValidators: true });
        id = categoryId;
        // A new URL name changes every link to the category and its products.
        if (before.slug !== doc.slug) data = { fromSlug: before.slug, toSlug: doc.slug };
      } else {
        const [created] = await CategoryModel.create([doc], { session });
        id = created._id.toString();
        createdId = id;
      }
      await AuditLogModel.create(
        [{ actorId: admin.id, action: categoryId ? "category.update" : "category.create", entity: "Category", entityId: id, data }],
        { session },
      );
      return "saved" as const;
    });
    if (outcome === "missing") return { status: "error", message: "This category no longer exists." };
  } catch (err) {
    if (isDuplicateKey(err)) return { status: "invalid", errors: { slug: "Another category already uses this URL name." } };
    console.error("saveCategory failed", err);
    return { status: "error", message: "Could not save. Please try again." };
  }

  // Public pages (names, icons, which categories show) and the admin lists both change.
  updateTag(CATALOG_TAG);
  revalidatePath("/admin", "layout");
  if (createdId) redirect(`/admin/categories/${createdId}?created=1`);
  return { status: "saved", at: Date.now() };
}

/**
 * Deletes an empty category. One that still has products can't be deleted, so no
 * product is ever left without a category; hide it instead, or move its products.
 */
export async function deleteCategory(categoryId: string): Promise<DeleteCategoryState> {
  const admin = await requireAdmin();
  if (!isValidObjectId(categoryId)) return { status: "error", message: "This category no longer exists." };

  try {
    await connectDb();
    const outcome = await mongoose.connection.transaction(async (session) => {
      const count = await ProductModel.countDocuments({ categoryId }).session(session);
      if (count > 0) return count;
      const category = await CategoryModel.findOneAndDelete({ _id: categoryId }, { session }).lean();
      if (!category) return "missing" as const;
      await AuditLogModel.create(
        [{ actorId: admin.id, action: "category.delete", entity: "Category", entityId: categoryId, data: { slug: category.slug, nameEn: category.nameEn } }],
        { session },
      );
      return "deleted" as const;
    });
    if (outcome === "missing") return { status: "error", message: "This category no longer exists." };
    if (typeof outcome === "number") {
      return {
        status: "error",
        message: `It still has ${outcome === 1 ? "1 product" : `${outcome} products`}. Move them to another category first, or hide this category instead.`,
      };
    }
  } catch (err) {
    console.error("deleteCategory failed", err);
    return { status: "error", message: "Could not delete. Please try again." };
  }

  updateTag(CATALOG_TAG);
  revalidatePath("/admin", "layout");
  redirect("/admin/categories?deleted=1");
}
