// Plain constants shared by models, validation and client components.
// Kept free of imports so the browser bundle never pulls in mongoose.

export const PRODUCT_STATUSES = ["DRAFT", "PUBLISHED"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];
