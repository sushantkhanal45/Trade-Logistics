// Plain constants shared by models, validation and client components.
// Kept free of imports so the browser bundle never pulls in mongoose.

/**
 * Icons a category can show (picked in the admin). Stored by name so renaming a
 * category's URL never changes its icon; components/product/CategoryIcon draws them.
 */
export const CATEGORY_ICONS = [
  "basket", "wheat", "sprout", "apple", "milk", "hard-hat", "brick", "cable", "lightbulb", "shirt",
  "footprints", "notebook", "cog", "wrench", "flame", "pill", "armchair", "car", "package",
] as const;
export type CategoryIconName = (typeof CATEGORY_ICONS)[number];

export const PRODUCT_STATUSES = ["DRAFT", "PUBLISHED"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

/** Quote requests and inquiries: new → being handled → done. */
export const LEAD_STATUSES = ["NEW", "IN_PROGRESS", "HANDLED"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: "New",
  IN_PROGRESS: "In progress",
  HANDLED: "Handled",
};
