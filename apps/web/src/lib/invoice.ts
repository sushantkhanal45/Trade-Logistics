import "server-only";
import { isValidObjectId, type Types } from "mongoose";
import { connectDb } from "./db";
import { countryName, HOME_COUNTRY } from "./countries";
import { hashToken } from "./order";
import { InvoiceModel, OrderModel, type Invoice, type Order } from "@/models";

/**
 * Everything printed on an invoice (FR-18). Built from the invoice and its order; the
 * order's items, prices and charges are frozen once paid, so the invoice can't drift.
 */
export type InvoiceView = {
  invoiceNo: string;
  status: "ISSUED" | "CANCELLED";
  cancelReason: string | null;
  issuedAt: Date;
  orderNo: string;
  buyer: { name: string; phone: string; email: string | null; lines: string[] };
  items: { name: string; quantity: number; unit: string; unitPricePaisa: number; lineTotalPaisa: number }[];
  subtotalPaisa: number;
  chargeLabel: string;
  chargePaisa: number;
  totalPaisa: number;
  transactionId: string | null;
  paidAt: Date | null;
};

type OrderForInvoice = Pick<
  Order,
  | "orderNo"
  | "customerName"
  | "mobile"
  | "email"
  | "country"
  | "fulfilment"
  | "address"
  | "city"
  | "region"
  | "postalCode"
  | "items"
  | "subtotalPaisa"
  | "deliveryChargePaisa"
  | "transactionId"
  | "verifiedAt"
> & { _id: Types.ObjectId };

const orderFields =
  "orderNo customerName mobile email country fulfilment address city region postalCode items subtotalPaisa deliveryChargePaisa transactionId verifiedAt";

/** The current invoice: the valid one, or else the most recently cancelled. */
async function latestInvoice(orderId: Types.ObjectId | string) {
  return InvoiceModel.findOne({ orderId }).sort({ status: -1, issuedAt: -1 }).lean<Invoice & { _id: Types.ObjectId }>();
}

function toView(order: OrderForInvoice, invoice: Invoice): InvoiceView {
  const abroad = order.country !== HOME_COUNTRY;
  const lines =
    order.fulfilment === "PICKUP"
      ? ["Collects from Kapilvastu"]
      : [order.address, [order.city, order.region, order.postalCode].filter(Boolean).join(", "), countryName(order.country, "en")].filter(
          (l): l is string => Boolean(l),
        );
  return {
    invoiceNo: invoice.invoiceNo,
    status: invoice.status,
    cancelReason: invoice.cancelReason ?? null,
    issuedAt: invoice.issuedAt,
    orderNo: order.orderNo,
    buyer: { name: order.customerName, phone: order.mobile, email: order.email ?? null, lines },
    items: order.items.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      unit: i.unit,
      unitPricePaisa: i.unitPricePaisa,
      lineTotalPaisa: i.lineTotalPaisa,
    })),
    subtotalPaisa: order.subtotalPaisa,
    chargeLabel: abroad ? "Freight and export charges" : order.fulfilment === "PICKUP" ? "Delivery (pickup)" : "Delivery",
    chargePaisa: order.deliveryChargePaisa ?? 0,
    // The amount actually invoiced, fixed when the payment was confirmed.
    totalPaisa: invoice.totalPaisa,
    transactionId: order.transactionId ?? null,
    paidAt: order.verifiedAt ?? null,
  };
}

/** For staff. Call only after requireAdmin(). */
export async function getInvoiceForOrder(orderId: string): Promise<InvoiceView | null> {
  if (!isValidObjectId(orderId)) return null;
  await connectDb();
  const [order, invoice] = await Promise.all([
    OrderModel.findById(orderId).select(orderFields).lean<OrderForInvoice>(),
    latestInvoice(orderId),
  ]);
  return order && invoice ? toView(order, invoice) : null;
}

/** For the buyer, through the same private link as their order page. */
export async function getBuyerInvoice(orderNo: string, token: string): Promise<InvoiceView | null> {
  if (!/^PITL-\d{4}-\d{2}-\d{5}$/.test(orderNo) || token.length < 20 || token.length > 64) return null;
  await connectDb();
  const order = await OrderModel.findOne({ orderNo, accessTokenHash: hashToken(token) }).select(orderFields).lean<OrderForInvoice>();
  if (!order) return null;
  const invoice = await latestInvoice(order._id);
  return invoice ? toView(order, invoice) : null;
}

/** Invoice number and status for links on the order pages. */
export async function getInvoiceSummary(orderId: Types.ObjectId | string): Promise<{ invoiceNo: string; status: "ISSUED" | "CANCELLED" } | null> {
  await connectDb();
  const invoice = await latestInvoice(orderId);
  return invoice ? { invoiceNo: invoice.invoiceNo, status: invoice.status } : null;
}
