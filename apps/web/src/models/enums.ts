// Plain constants shared by models, validation and client components.
// Kept free of imports so the browser bundle never pulls in mongoose.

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
