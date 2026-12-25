// Leads: everything sent through the contact form (FR-03, FR-06, FR-07).
import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { INQUIRY_KEEP_DAYS, LEAD_STATUSES } from "./enums";

export { LEAD_STATUSES };
/**
 * Which topic the visitor chose on the contact form: CONTACT = "Something else",
 * TRADE = "Import / export", BUYING = "Buying products". (TRADE records from the old
 * import-export form may also carry `details`.)
 */
export const INQUIRY_TYPES = ["CONTACT", "TRADE", "BUYING"] as const;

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
// Admin inbox: one status tab, newest first; and the "All" tab.
inquirySchema.index({ status: 1, createdAt: -1, _id: -1 });
inquirySchema.index({ createdAt: -1, _id: -1 });
// MongoDB deletes each enquiry by itself once it is this old. The Google Sheet keeps its row.
inquirySchema.index({ createdAt: 1 }, { expireAfterSeconds: INQUIRY_KEEP_DAYS * 24 * 3600 });

/** How many contact messages one sender sent in one hour (lib/leads/limit.ts). */
const contactLimitSchema = new Schema({
  _id: { type: String, required: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});
contactLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type ContactLimit = InferSchemaType<typeof contactLimitSchema>;
export const ContactLimitModel =
  (models.ContactLimit as Model<ContactLimit>) ?? model<ContactLimit>("ContactLimit", contactLimitSchema);

export type Inquiry = InferSchemaType<typeof inquirySchema>;

export const InquiryModel = (models.Inquiry as Model<Inquiry>) ?? model("Inquiry", inquirySchema);
