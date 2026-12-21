"use server";

import mongoose, { isValidObjectId } from "mongoose";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { after } from "next/server";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { CATALOG_TAG } from "@/lib/catalog";
import { deletePhotos, productUploadTicket } from "@/lib/cloudinary";
import { PRODUCT_PHOTO_ID, type UploadTicket } from "@/lib/product-photos";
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
    images: data.photos,
  };
}

const isDuplicateKey = (err: unknown) =>
  typeof err === "object" && err !== null && "code" in err && (err as { code: unknown }).code === 11000;

/**
 * Creates a product (productId empty) or updates one. Re-checks the session on the
 * server; a price change and its PriceChange record (FR-09) are written in one
 * transaction so the history can't disagree with the product. Photos taken off the
 * product are deleted from Cloudinary once the save has committed.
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
  let removedPhotos: string[] = [];
  try {
    await connectDb();

    if (!(await CategoryModel.exists({ _id: data.categoryId }))) {
      return { status: "invalid", errors: { categoryId: "Choose a category." } };
    }

    const existing = productId
      ? await ProductModel.findById(productId).select("estimatedPricePaisa images").lean()
      : null;
    if (productId && !existing) return { status: "error", message: "This product no longer exists." };

    const kept = new Set(data.photos.map((p) => p.publicId));
    removedPhotos = (existing?.images ?? []).map((i) => i.publicId).filter((id) => !kept.has(id));

    const oldPrice = existing?.estimatedPricePaisa ?? null;
    const priceChanged = productId ? oldPrice !== doc.estimatedPricePaisa : doc.estimatedPricePaisa !== null;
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
  if (removedPhotos.length) after(() => deletePhotos(removedPhotos));
  if (createdId) redirect(`/admin/products/${createdId}?created=1`);
  return { status: "saved", at: Date.now() };
}

export type UploadTicketResult = { ok: true; ticket: UploadTicket } | { ok: false; message: string };

/** Signed permission for the browser to upload one product photo to Cloudinary. */
export async function getPhotoUploadTicket(): Promise<UploadTicketResult> {
  await requireAdmin();
  const ticket = productUploadTicket();
  return ticket
    ? { ok: true, ticket }
    : { ok: false, message: "Photo uploads are not set up yet: the Cloudinary keys are missing on the server." };
}

/**
 * Deletes a photo that was uploaded in the form but removed again before saving, so it
 * doesn't sit unused on Cloudinary. A photo that any product still uses is never deleted
 * here; those go when the product is saved without them.
 */
export async function discardUnsavedPhoto(publicId: string): Promise<void> {
  await requireAdmin();
  if (!PRODUCT_PHOTO_ID.test(publicId)) return;
  await connectDb();
  if (await ProductModel.exists({ "images.publicId": publicId })) return;
  await deletePhotos([publicId]);
}
