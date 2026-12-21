// Leads (FR-03, FR-07, FR-06).
import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

export const LEAD_STATUSES = ["NEW", "IN_PROGRESS", "HANDLED"] as const;
export const INQUIRY_TYPES = ["CONTACT", "TRADE"] as const;

const quoteItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product" },
    name: { type: String, required: true },
    quantity: { type: Number, required: true },
    unit: { type: String, required: true },
  },
  { _id: false },
);

const quoteRequestSchema = new Schema(
  {
    /** e.g. RFQ-2083-09-00001 */
    refNo: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    mobile: { type: String, required: true },
    email: String,
    businessName: String,
    items: { type: [quoteItemSchema], required: true },
    deliveryLocation: String,
    message: String,
    status: { type: String, enum: LEAD_STATUSES, default: "NEW" },
    sheetSyncedAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const inquirySchema = new Schema(
  {
    refNo: { type: String, required: true, unique: true },
    type: { type: String, enum: INQUIRY_TYPES, required: true },
    name: { type: String, required: true },
    mobile: { type: String, required: true },
    email: String,
    /** Trade inquiries come from companies, so their name matters. */
    businessName: String,
    message: { type: String, required: true },
    /** Trade inquiry extras. */
    details: {
      goods: String,
      quantity: String,
      origin: String,
      destination: String,
    },
    status: { type: String, enum: LEAD_STATUSES, default: "NEW" },
    sheetSyncedAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type QuoteRequest = InferSchemaType<typeof quoteRequestSchema>;
export type Inquiry = InferSchemaType<typeof inquirySchema>;

export const QuoteRequestModel =
  (models.QuoteRequest as Model<QuoteRequest>) ?? model("QuoteRequest", quoteRequestSchema);
export const InquiryModel = (models.Inquiry as Model<Inquiry>) ?? model("Inquiry", inquirySchema);
