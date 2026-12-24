// Orders, payment, invoice (FR-13 to FR-16, FR-18). Money in whole paisa.
import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const { ObjectId } = Schema.Types;

export const ORDER_STATUSES = [
  /** International orders (FR-19): freight, export papers and total are confirmed before payment. */
  "AWAITING_CONFIRMATION",
  "PENDING_PAYMENT",
  "PLACED",
  "PAYMENT_SUBMITTED",
  "PAYMENT_VERIFIED",
  "PROCESSING",
  "DISPATCHED",
  "READY_FOR_PICKUP",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
] as const;
export const FULFILMENTS = ["DELIVERY", "PICKUP"] as const;
export const PAYMENT_METHODS = ["QR", "CASH"] as const;
/** Where the order came from: the website cart, or entered by staff from a WhatsApp chat (FR-04). */
export const ORDER_SOURCES = ["WEBSITE", "WHATSAPP"] as const;

/** Prices are snapshotted at order time; invoices use these, not current prices. */
const orderItemSchema = new Schema({
  productId: { type: ObjectId, ref: "Product", default: null },
  name: { type: String, required: true },
  unit: { type: String, required: true },
  quantity: { type: Number, required: true },
  unitPricePaisa: { type: Number, required: true },
  lineTotalPaisa: { type: Number, required: true },
});

const orderSchema = new Schema(
  {
    /** e.g. PITL-2083-09-00001 (year-month lets us find the Google Sheet tab) */
    orderNo: { type: String, required: true, unique: true },
    source: { type: String, enum: ORDER_SOURCES, default: "WEBSITE" },
    /** Staff member who entered a WhatsApp order. */
    createdById: { type: ObjectId, ref: "AdminUser", default: null },
    status: { type: String, enum: ORDER_STATUSES, required: true },
    locale: { type: String, default: "en" },
    customerName: { type: String, required: true },
    /** Nepal: 10-digit mobile. Elsewhere: E.164, e.g. +919876543210. */
    mobile: { type: String, required: true, index: true },
    email: String,
    /** ISO 3166-1 alpha-2 of the delivery country (FR-19). */
    country: { type: String, required: true, default: "NP" },
    fulfilment: { type: String, enum: FULFILMENTS, required: true },
    address: String,
    city: String,
    region: String,
    postalCode: String,
    preferredDate: Date,
    notes: String,
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    items: { type: [orderItemSchema], required: true },
    subtotalPaisa: { type: Number, required: true },
    deliveryChargePaisa: { type: Number, default: 0 },
    /** Set when staff confirm the delivery/freight charge, so a confirmed 0 reads "free", not "to be confirmed". */
    deliveryConfirmed: { type: Boolean, default: false },
    totalPaisa: { type: Number, required: true },
    transactionId: String,
    /** When the buyer last reported a payment, so the open admin can announce it once. */
    paymentReportedAt: Date,
    /** Private Google Drive link, never public. */
    screenshotUrl: String,
    whatsappConsent: { type: Boolean, default: false },
    termsAccepted: { type: Boolean, default: false },
    verifiedById: { type: ObjectId, ref: "AdminUser", default: null },
    verifiedAt: Date,
    rejectionReason: String,
    /** Separate manual bill number if the firm issues one (FR-16). */
    manualBillNo: String,
    expiresAt: Date,
    sheetSyncedAt: Date,
    /** SHA-256 of the token in the buyer's private order link (no login). */
    accessTokenHash: { type: String, required: true, unique: true },
    /**
     * The same token, encrypted with OUTBOX_SECRET, so later emails (invoice, payment not found,
     * total confirmed) can include the buyer's link. Never read unless asked for.
     */
    accessTokenSealed: { type: String, select: false },
  },
  { timestamps: true },
);
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ country: 1, status: 1, createdAt: -1 });
// The open admin's alert check (lib/admin/order-alerts.ts) runs these every 30 seconds.
orderSchema.index({ source: 1, createdAt: -1 });
orderSchema.index({ paymentReportedAt: -1 }, { sparse: true });

export const INVOICE_STATUSES = ["ISSUED", "CANCELLED"] as const;

/**
 * Generated automatically when payment is verified (FR-18). Never edited;
 * corrections cancel and re-issue with the next number.
 */
const invoiceSchema = new Schema({
  /** e.g. INV-2083-09-00001, sequential without gaps (see nextSequence) */
  invoiceNo: { type: String, required: true, unique: true },
  orderId: { type: ObjectId, ref: "Order", required: true },
  status: { type: String, enum: INVOICE_STATUSES, default: "ISSUED" },
  issuedAt: { type: Date, default: Date.now },
  totalPaisa: { type: Number, required: true },
  /**
   * Unused for now: the invoice is a printable page, which buyers open through their
   * order's private link (so it needs no token of its own) and staff from the admin.
   */
  pdfUrl: String,
  cancelReason: String,
  /** The cancelled invoice this one re-issues, if any. */
  replacesId: { type: ObjectId, ref: "Invoice" },
});
invoiceSchema.index({ replacesId: 1 }, { unique: true, sparse: true });
/** At most one valid invoice per order; cancelled ones stay for the record. */
invoiceSchema.index({ orderId: 1 }, { unique: true, partialFilterExpression: { status: "ISSUED" } });

export type Order = InferSchemaType<typeof orderSchema>;
export type OrderItem = InferSchemaType<typeof orderItemSchema>;
export type Invoice = InferSchemaType<typeof invoiceSchema>;

export const OrderModel = (models.Order as Model<Order>) ?? model("Order", orderSchema);
export const InvoiceModel = (models.Invoice as Model<Invoice>) ?? model("Invoice", invoiceSchema);
