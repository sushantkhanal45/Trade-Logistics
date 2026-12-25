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

/** Enquiries: new → being handled → done. */
/** Enquiries are deleted this many days after they arrive, whatever their status. */
export const INQUIRY_KEEP_DAYS = 365;

export const LEAD_STATUSES = ["NEW", "IN_PROGRESS", "HANDLED"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: "New",
  IN_PROGRESS: "In progress",
  HANDLED: "Handled",
};
