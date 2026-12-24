import "server-only";
import { isValidObjectId } from "mongoose";
import { AdminUserModel, InquiryModel, InvoiceModel, OrderModel, QuoteRequestModel } from "@/models";
import { formatQuantity } from "@/lib/admin/format";
import { ORDER_STATUS_LABELS } from "@/lib/admin/order-workflow";
import { LEAD_STATUS_LABELS } from "@/models/enums";
import { formatDay } from "@/lib/calendar-day";

// What each record looks like as a row of the monthly Google Sheet (FR-17).
// Rows are always built from the record as it is now, so a sync that runs late or
// twice still writes the right thing.

/**
 * PRD FR-17 column list. In the sheet these start at column B: column A is the owner's
 * "Seen" checkbox, added by apps-script/Code.gs, so the reference (key) is in column C.
 */
export const SHEET_HEADERS = [
  "Record type",
  "Reference no.",
  "Date and time",
  "Name",
  "Mobile",
  "Email",
  "Business name",
  "Products and quantities",
  "Delivery or pickup",
  "Country",
  "Address",
  "Amount (NPR)",
  "Payment method",
  "Transaction ID",
  "Screenshot link",
  "Status",
  "Verified by",
  "Verified at",
  "Invoice no.",
  "Invoice link",
  "Bill no.",
  "WhatsApp sent (Y/N)",
  "Notes",
] as const;

/**
 * Contact-form messages go to their own monthly tab ("2026-12 Dec Contact") with the
 * contact form's fields. The reference is the second column, so in the sheet it is in
 * column C again (after the "Seen" tick), where Code.gs looks for it.
 */
export const CONTACT_SHEET_HEADERS = [
  "Topic",
  "Reference no.",
  "Date and time",
  "Name",
  "Mobile",
  "Email",
  "Message",
  "Status",
] as const;

type Column = (typeof SHEET_HEADERS)[number];
type ContactColumn = (typeof CONTACT_SHEET_HEADERS)[number];
export type SheetEntity = "QuoteRequest" | "Inquiry" | "Order";
export type SheetRecord = { tab: string; refNo: string; headers: readonly string[]; row: (string | number)[] };

/** The contact form's topic as the owner reads it. */
const CONTACT_TOPIC_LABELS = { BUYING: "Buying products", TRADE: "Import / export", CONTACT: "Something else" } as const;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * "RFQ-2026-12-00001" -> "2026-12 Dec". The tab comes from the reference, not the clock,
 * so a record and its later status changes always land in the same tab.
 */
export function tabFor(refNo: string): string {
  const m = /-(\d{4})-(\d{2})-\d+$/.exec(refNo);
  if (!m) throw new Error(`Reference ${refNo} has no year and month.`);
  return `${m[1]}-${m[2]} ${MONTHS[Number(m[2]) - 1]}`;
}

/** "2026-12-21 14:05", Nepal time; sorts correctly as text. */
const stamp = (d: Date | null | undefined) =>
  d ? new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Kathmandu" }).format(d) : "";

const countryName = (code: string) => new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;

function toRow(values: Partial<Record<Column, string | number | null | undefined>>): (string | number)[] {
  return SHEET_HEADERS.map((h) => values[h] ?? "");
}

function toContactRow(values: Partial<Record<ContactColumn, string | number | null | undefined>>): (string | number)[] {
  return CONTACT_SHEET_HEADERS.map((h) => values[h] ?? "");
}

const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");

/** The row for one record, or null if it no longer exists (nothing to write). */
export async function sheetRecord(entity: SheetEntity, id: string): Promise<SheetRecord | null> {
  if (!isValidObjectId(id)) return null;

  if (entity === "QuoteRequest") {
    const q = await QuoteRequestModel.findById(id).lean();
    if (!q) return null;
    return {
      tab: tabFor(q.refNo),
      refNo: q.refNo,
      headers: SHEET_HEADERS,
      row: toRow({
        "Record type": "Contact: Buying products",
        "Reference no.": q.refNo,
        "Date and time": stamp(q.createdAt),
        Name: q.name,
        Mobile: q.mobile,
        Email: q.email,
        "Business name": q.businessName,
        "Products and quantities": q.items.map((i) => `${i.name}: ${formatQuantity(i.quantity, i.unit)}`).join("; "),
        Address: q.deliveryLocation,
        Status: LEAD_STATUS_LABELS[q.status],
        Notes: q.message,
      }),
    };
  }

  if (entity === "Inquiry") {
    const i = await InquiryModel.findById(id).lean();
    if (!i) return null;
    // Enquiries from the old import-export form also carried goods and route details.
    const d = i.details;
    const trade = d?.goods
      ? [d.goods, d.quantity && `quantity ${d.quantity}`, d.origin && `from ${d.origin}`, d.destination && `to ${d.destination}`]
          .filter(Boolean)
          .join(", ")
      : "";
    return {
      tab: `${tabFor(i.refNo)} Contact`,
      refNo: i.refNo,
      headers: CONTACT_SHEET_HEADERS,
      row: toContactRow({
        Topic: CONTACT_TOPIC_LABELS[i.type],
        "Reference no.": i.refNo,
        "Date and time": stamp(i.createdAt),
        Name: i.businessName ? `${i.name} (${i.businessName})` : i.name,
        Mobile: i.mobile,
        Email: i.email,
        Message: trade ? `${trade}\n${i.message}` : i.message,
        Status: LEAD_STATUS_LABELS[i.status],
      }),
    };
  }

  const o = await OrderModel.findById(id).lean();
  if (!o) return null;
  const [verifier, creator, invoice] = await Promise.all([
    o.verifiedById ? AdminUserModel.findById(o.verifiedById).select("name").lean() : null,
    o.createdById ? AdminUserModel.findById(o.createdById).select("name").lean() : null,
    InvoiceModel.findOne({ orderId: o._id, status: "ISSUED" }).select("invoiceNo").lean(),
  ]);
  const address = [o.address, o.city, o.region, o.postalCode].filter(Boolean).join(", ");
  return {
    tab: tabFor(o.orderNo),
    refNo: o.orderNo,
    headers: SHEET_HEADERS,
    row: toRow({
      "Record type": "Order",
      "Reference no.": o.orderNo,
      "Date and time": stamp(o.createdAt),
      Name: o.customerName,
      Mobile: o.mobile,
      Email: o.email,
      "Products and quantities": o.items.map((i) => `${i.name}: ${formatQuantity(i.quantity, i.unit)}`).join("; "),
      "Delivery or pickup": o.fulfilment === "DELIVERY" ? "Delivery" : "Pickup",
      Country: countryName(o.country),
      Address: address,
      "Amount (NPR)": o.totalPaisa / 100,
      "Payment method": o.paymentMethod === "QR" ? "QR" : "Cash",
      "Transaction ID": o.transactionId,
      "Screenshot link": o.screenshotUrl,
      Status: ORDER_STATUS_LABELS[o.status],
      "Verified by": verifier?.name ?? (o.verifiedById ? "Unknown" : ""),
      "Verified at": stamp(o.verifiedAt),
      "Invoice no.": invoice?.invoiceNo,
      // Staff link: the invoice page needs the admin sign-in.
      "Invoice link": invoice && siteUrl() ? `${siteUrl()}/admin/orders/${o._id.toString()}/invoice` : "",
      "Bill no.": o.manualBillNo,
      Notes: [
        o.source === "WHATSAPP" && `WhatsApp order, entered by ${creator?.name ?? "staff"}`,
        o.preferredDate && `Preferred date: ${formatDay(o.preferredDate)}`,
        o.notes,
        o.rejectionReason && `Payment rejected: ${o.rejectionReason}`,
      ]
        .filter(Boolean)
        .join(" | "),
    }),
  };
}

/** Marks the record as written to the sheet (shown in the admin). */
export async function markSynced(entity: SheetEntity, id: string): Promise<void> {
  const update = { $set: { sheetSyncedAt: new Date() } };
  if (entity === "QuoteRequest") await QuoteRequestModel.updateOne({ _id: id }, update);
  else if (entity === "Inquiry") await InquiryModel.updateOne({ _id: id }, update);
  else await OrderModel.updateOne({ _id: id }, update, { timestamps: false });
}
