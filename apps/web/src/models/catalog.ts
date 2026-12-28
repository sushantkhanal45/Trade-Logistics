// Catalog (FR-01, FR-09, FR-12). Requirement IDs refer to the PRD.
// Money is stored in whole paisa (NPR × 100) so sums stay exact.
import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { CATEGORY_ICONS, PRODUCT_STATUSES } from "./enums";

export { CATEGORY_ICONS, PRODUCT_STATUSES };

const { ObjectId } = Schema.Types;

const categorySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    nameEn: { type: String, required: true },
    nameNe: String,
    icon: { type: String, enum: CATEGORY_ICONS, default: "package" },
    sortOrder: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
    /** Blocks every product in this category from the cart (e.g. fuel/coal until confirmed). */
    cartBlocked: { type: Boolean, default: false },
  },
  { timestamps: true },
);

/** A photo on Cloudinary. Array order is display order; the first is the cover. */
const productImageSchema = new Schema(
  {
    publicId: { type: String, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    categoryId: { type: ObjectId, ref: "Category", required: true },
    nameEn: { type: String, required: true },
    nameNe: String,
    descriptionEn: String,
    descriptionNe: String,
    /** kg, bag, piece, box, litre... */
    unit: { type: String, required: true },
    /** The unit in Nepali (केजी, बोरा, थान…), shown on the Nepali site; falls back to `unit`. */
    unitNe: String,
    minOrderQty: Number,
    /** Price per unit in paisa. Null = "Ask for price", not sellable via cart. */
    estimatedPricePaisa: { type: Number, default: null },
    /** True when that price is the real price, shown as "Price"; false = shown as an estimate. */
    realPrice: { type: Boolean, default: false },
    inStock: { type: Boolean, default: true },
    cartBlocked: { type: Boolean, default: false },
    /** FR-19: may be ordered from outside Nepal. Off until the admin confirms export is allowed. */
    availableForExport: { type: Boolean, default: false },
    status: { type: String, enum: PRODUCT_STATUSES, default: "DRAFT" },
    sortOrder: { type: Number, default: 0 },
    images: { type: [productImageSchema], default: [] },
  },
  { timestamps: true },
);
// Category pages: filter by category + status, read in display order (also serves plain category lookups).
productSchema.index({ categoryId: 1, status: 1, sortOrder: 1, _id: 1 });
productSchema.index({ updatedAt: -1, _id: -1 }); // admin list order

/** Every estimated-price change, with who made it (FR-09). */
const priceChangeSchema = new Schema({
  productId: { type: ObjectId, ref: "Product", required: true, index: true },
  oldPricePaisa: { type: Number, default: null },
  newPricePaisa: { type: Number, default: null },
  changedById: { type: ObjectId, ref: "AdminUser", required: true },
  changedAt: { type: Date, default: Date.now },
});

export type Category = InferSchemaType<typeof categorySchema>;
export type Product = InferSchemaType<typeof productSchema>;
export type PriceChange = InferSchemaType<typeof priceChangeSchema>;

// `models.X ??` reuses the compiled model across dev hot reloads.
export const CategoryModel = (models.Category as Model<Category>) ?? model("Category", categorySchema);
export const ProductModel = (models.Product as Model<Product>) ?? model("Product", productSchema);
export const PriceChangeModel =
  (models.PriceChange as Model<PriceChange>) ?? model("PriceChange", priceChangeSchema);
