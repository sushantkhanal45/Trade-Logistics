"use server";

import mongoose, { isValidObjectId } from "mongoose";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { connectDb } from "@/lib/db";
import { can, requireAdmin } from "@/lib/auth/dal";
import { CATALOG_TAG } from "@/lib/catalog";
import { productSchema, type ProductField, type ProductInput } from "@/lib/validation/product";
import { AuditLogModel, CategoryModel, PriceChangeModel, ProductModel } from "@/models";

export type ProductFormState =
  | { status: "idle" }
  | { status: "saved"; at: number }
  | { status: "invalid"; errors: Partial<Record<ProductField, string>> }
  | { status: "error"; message: string };

const toPaisa = (npr: number | null) => (npr === null ? null : Math.round(npr * 100));

function toDocument(data: ProductInput) {
  return {
    nameEn: data.nameEn,
    nameNe: data.nameNe,
    slug: data.slug,
    categoryId: data.categoryId,
    unit: data.unit,
    descriptionEn: data.descriptionEn,
    descriptionNe: data.descriptionNe,
    estimatedPricePaisa: toPaisa(data.price),
    minOrderQty: data.minOrderQty,
    inStock: data.inStock,
    cartBlocked: data.cartBlocked,
    availableForExport: data.availableForExport,
    status: data.status,
    sortOrder: data.sortOrder,
  };
}

const isDuplicateKey = (err: unknown) =>
  typeof err === "object" && err !== null && "code" in err && (err as { code: unknown }).code === 11000;

/**
 * Creates a product (productId empty) or updates one. Re-checks the session and the
 * price permission on the server; a price change and its PriceChange record (FR-09)
 * are written in one transaction so the history can't disagree with the product.
 */
export async function saveProduct(
  productId: string | null,
  _prev: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const admin = await requireAdmin();

  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const errors: Partial<Record<ProductField, string>> = {};
    for (const issue of parsed.error.issues) errors[issue.path[0] as ProductField] ??= issue.message;
    return { status: "invalid", errors };
  }
  const data = parsed.data;
  const doc = toDocument(data);

  if (productId !== null && !isValidObjectId(productId)) {
    return { status: "error", message: "This product no longer exists." };
  }

  let createdId: string | null = null;
  try {
    await connectDb();

    if (!(await CategoryModel.exists({ _id: data.categoryId }))) {
      return { status: "invalid", errors: { categoryId: "Choose a category." } };
    }

    const existing = productId
      ? await ProductModel.findById(productId).select("estimatedPricePaisa").lean()
      : null;
    if (productId && !existing) return { status: "error", message: "This product no longer exists." };

    const oldPrice = existing?.estimatedPricePaisa ?? null;
    const priceChanged = productId ? oldPrice !== doc.estimatedPricePaisa : doc.estimatedPricePaisa !== null;
    if (priceChanged && !can(admin, "editPrices")) {
      return {
        status: "invalid",
        errors: { price: "You don't have permission to change prices. Ask the owner." },
      };
    }

    await mongoose.connection.transaction(async (session) => {
      let id: string;
      if (productId) {
        await ProductModel.updateOne({ _id: productId }, { $set: doc }, { session, runValidators: true });
        id = productId;
      } else {
        const [created] = await ProductModel.create([doc], { session });
        id = created._id.toString();
        createdId = id;
      }

      if (priceChanged) {
        await PriceChangeModel.create(
          [{ productId: id, oldPricePaisa: oldPrice, newPricePaisa: doc.estimatedPricePaisa, changedById: admin.id }],
          { session },
        );
      }
      await AuditLogModel.create(
        [
          {
            actorId: admin.id,
            action: productId ? "product.update" : "product.create",
            entity: "Product",
            entityId: id,
            data: priceChanged ? { oldPricePaisa: oldPrice, newPricePaisa: doc.estimatedPricePaisa } : undefined,
          },
        ],
        { session },
      );
    });
  } catch (err) {
    if (isDuplicateKey(err)) {
      return { status: "invalid", errors: { slug: "Another product already uses this URL name." } };
    }
    console.error("saveProduct failed", err);
    return { status: "error", message: "Could not save. Please try again." };
  }

  updateTag(CATALOG_TAG);
  if (createdId) redirect(`/admin/products/${createdId}?created=1`);
  return { status: "saved", at: Date.now() };
}
