import "server-only";
import { latinDigits } from "@/lib/validation/common";
import { isValidObjectId, type Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { countryName, HOME_COUNTRY } from "@/lib/countries";
import { getInvoiceSummary } from "@/lib/invoice";
import { AdminUserModel, AuditLogModel, OrderModel } from "@/models";
import { formatQuantity } from "./format";
import type { LineChange } from "./order-edit";
import { orderFilterQuery, type OrderFilters } from "./order-filters";
import { existingProductIds } from "./products";
import { LEADS_PAGE_SIZE, pageInfo } from "./leads";
import { ORDER_STATUS_LABELS, ORDER_TABS, TAB_STATUSES, type Fulfilment, type OrderStatus, type OrderTab } from "./order-workflow";
import { formatDay } from "@/lib/calendar-day";
import { isPaymentOverdue } from "@/lib/payment-window";

// Orders (FR-16, FR-19) as staff see them. Never cached; every export checks the session.

export const ORDERS_PAGE_SIZE = LEADS_PAGE_SIZE;

export type OrderRow = {
  id: string;
  orderNo: string;
  customerName: string;
  mobile: string;
  /** English country name; null for Nepal. */
  abroad: string | null;
  firstItem: string;
  moreItems: number;
  totalPaisa: number;
  status: OrderStatus;
  /** Nepal order whose payment window has passed. */
  overdue: boolean;
  createdAt: string;
};

export type OrderList = {
  rows: OrderRow[];
  total: number;
  page: number;
  pageCount: number;
  /** Per tab, within the active filters (not the search). */
  counts: Record<OrderTab, number>;
  /** Countries that have orders, for the country filter. */
  countries: { code: string; name: string }[];
};

export type OrderLine = {
  /** The line's own id, so a correction changes exactly this line. */
  lineId: string;
  name: string;
  unit: string;
  quantity: number;
  unitPricePaisa: number;
  lineTotalPaisa: number;
  productId: string | null;
};

export type OrderActivity = {
  id: string;
  /** Audit action, e.g. "order.cancel". */
  action: string;
  actor: string;
  /** Plain-English summary, e.g. "confirmed the total: NPR 12,800". */
  summary: string;
  note: string | null;
  at: string;
};

export type OrderDetail = {
  id: string;
  orderNo: string;
  status: OrderStatus;
  locale: "en" | "ne";
  customerName: string;
  mobile: string;
  email: string | null;
  country: string;
  countryLabel: string;
  abroad: boolean;
  fulfilment: Fulfilment;
  address: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  /** Calendar day the buyer asked for, e.g. "5 Jan 2027". */
  preferredDate: string | null;
  notes: string | null;
  /** Website cart, or entered by staff from WhatsApp (FR-04). */
  source: "WEBSITE" | "WHATSAPP";
  /** Who entered a WhatsApp order. */
  createdBy: string | null;
  /** Ticked at checkout (FR-13); orders entered by staff have neither. */
  termsAccepted: boolean;
  whatsappConsent: boolean;
  items: OrderLine[];
  subtotalPaisa: number;
  deliveryChargePaisa: number;
  deliveryConfirmed: boolean;
  totalPaisa: number;
  transactionId: string | null;
  manualBillNo: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  rejectionReason: string | null;
  expiresAt: string | null;
  /** Nepal order whose payment window has passed. */
  overdue: boolean;
  invoice: { invoiceNo: string; status: "ISSUED" | "CANCELLED" } | null;
  createdAt: string;
  activity: OrderActivity[];
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Order number, customer name, an item's name, or phone however it was typed ("+977 981-…", "+91 98…"). */
export function orderSearch(q: string | undefined): Record<string, unknown> {
  const text = q?.trim().slice(0, 80);
  if (!text) return {};
  const re = new RegExp(escapeRegex(text), "i");
  const or: Record<string, unknown>[] = [{ orderNo: re }, { customerName: re }, { "items.name": re }];
  const digits = latinDigits(text).replace(/\D/g, "").replace(/^977(?=9)/, "");
  if (digits.length >= 4) or.push({ mobile: new RegExp(escapeRegex(digits)) });
  return { $or: or };
}

const tabFilter = (tab: OrderTab) => (tab === "ALL" ? {} : { status: { $in: TAB_STATUSES[tab] } });

async function tabCounts(match: Record<string, unknown>): Promise<Record<OrderTab, number>> {
  const grouped = await OrderModel.aggregate<{ _id: OrderStatus; n: number }>([
    { $match: match },
    { $group: { _id: "$status", n: { $sum: 1 } } },
  ]);
  const counts = Object.fromEntries(ORDER_TABS.map((t) => [t, 0])) as Record<OrderTab, number>;
  for (const g of grouped) {
    counts.ALL += g.n;
    for (const [tab, statuses] of Object.entries(TAB_STATUSES)) {
      if (statuses.includes(g._id)) counts[tab as OrderTab] += g.n;
    }
  }
  return counts;
}

/** For the dashboard tile: foreign totals to confirm plus payments to verify. */
export async function countOrdersNeedingAction(): Promise<number> {
  await requireAdmin();
  await connectDb();
  return OrderModel.countDocuments(tabFilter("ACTION"));
}

const isOverdue = (status: OrderStatus, expiresAt: Date | null | undefined) => isPaymentOverdue(status, expiresAt);

export async function listOrders(
  tab: OrderTab,
  q: string | undefined,
  filters: OrderFilters = {},
  requestedPage = 1,
): Promise<OrderList> {
  await requireAdmin();
  await connectDb();

  const filtered = orderFilterQuery(filters);
  const query = { ...filtered, ...tabFilter(tab), ...orderSearch(q) };
  const [total, counts, codes] = await Promise.all([
    OrderModel.countDocuments(query),
    tabCounts(filtered),
    OrderModel.distinct("country") as Promise<string[]>,
  ]);
  const { page, pageCount, skip } = pageInfo(total, requestedPage);

  const docs = await OrderModel.find(query)
    // Oldest first where staff work through a queue; newest first for history.
    .sort(tab === "ACTION" || tab === "FULFIL" ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(ORDERS_PAGE_SIZE)
    .select("orderNo customerName mobile country items totalPaisa status expiresAt createdAt")
    .lean();

  const rows = docs.map((d) => ({
    id: d._id.toString(),
    orderNo: d.orderNo,
    customerName: d.customerName,
    mobile: d.mobile,
    abroad: d.country !== HOME_COUNTRY ? countryName(d.country, "en") : null,
    firstItem: d.items[0] ? `${d.items[0].name} · ${formatQuantity(d.items[0].quantity, d.items[0].unit)}` : "—",
    moreItems: Math.max(0, d.items.length - 1),
    totalPaisa: d.totalPaisa,
    status: d.status,
    overdue: isOverdue(d.status, d.expiresAt),
    createdAt: d.createdAt.toISOString(),
  }));
  const countries = codes
    .map((code) => ({ code, name: countryName(code, "en") }))
    .sort((a, b) => (a.code === HOME_COUNTRY ? -1 : b.code === HOME_COUNTRY ? 1 : a.name.localeCompare(b.name)));
  return { rows, total, page, pageCount, counts, countries };
}

const npr = (paisa: number) => `NPR ${(paisa / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

type ActivityData = {
  from?: OrderStatus;
  to?: OrderStatus;
  note?: string;
  reason?: string;
  deliveryChargePaisa?: number;
  totalPaisa?: number;
  transactionId?: string;
  invoiceNo?: string;
  changes?: LineChange[];
  /** Hours given to pay when the payment window was reopened. */
  hours?: number;
};

function describeChange(c: LineChange): string {
  if ("removed" in c) return `removed ${c.name}`;
  const parts = [
    c.quantity && `quantity ${formatQuantity(c.quantity[0], c.unit)} → ${formatQuantity(c.quantity[1], c.unit)}`,
    c.unitPricePaisa && `price ${npr(c.unitPricePaisa[0])} → ${npr(c.unitPricePaisa[1])}`,
  ].filter(Boolean);
  return `${c.name} ${parts.join(", ")}`;
}

function summarise(action: string, d: ActivityData): string {
  switch (action) {
    case "order.confirm-total":
      return `set ${d.deliveryChargePaisa ? `delivery/freight to ${npr(d.deliveryChargePaisa)}` : "no delivery/freight charge"}; total ${npr(d.totalPaisa ?? 0)}`;
    case "order.verify-payment":
      return `confirmed the payment${d.transactionId ? ` (${d.transactionId})` : ""}${d.invoiceNo ? ` and issued invoice ${d.invoiceNo}` : ""}`;
    case "order.reject-payment":
      return "could not find the payment and asked the buyer to check it";
    case "order.cancel":
      return "cancelled the order";
    case "order.refund":
      return "marked the order refunded and cancelled its invoice";
    case "order.note":
      return "added a note";
    case "order.create":
      return "entered the order from WhatsApp";
    case "order.new-link":
      return "made a new link for the buyer (the old one stopped working)";
    case "order.reopen-payment":
      return `gave the buyer ${d.hours ? `${d.hours} more hours` : "more time"} to pay`;
    case "order.edit-items":
      return `corrected the items: ${(d.changes ?? []).map(describeChange).join("; ")}; total ${npr(d.totalPaisa ?? 0)}`;
    default:
      return d.to ? `moved it to ${ORDER_STATUS_LABELS[d.to]}` : "updated the order";
  }
}

async function orderActivity(id: string): Promise<OrderActivity[]> {
  const logs = await AuditLogModel.find({ entity: "Order", entityId: id }).sort({ createdAt: -1, _id: -1 }).limit(50).lean();
  const names = new Map(
    (
      await AdminUserModel.find({ _id: { $in: logs.map((l) => l.actorId) } })
        .select("name")
        .lean<{ _id: Types.ObjectId; name: string }[]>()
    ).map((u) => [u._id.toString(), u.name]),
  );
  return logs.map((l) => {
    const data = (l.data ?? {}) as ActivityData;
    return {
      id: l._id.toString(),
      action: l.action,
      actor: (l.actorId && names.get(l.actorId.toString())) ?? "Unknown",
      summary: summarise(l.action, data),
      note: data.reason ?? data.note ?? null,
      at: l.createdAt.toISOString(),
    };
  });
}

export async function getOrder(id: string): Promise<OrderDetail | null> {
  await requireAdmin();
  if (!isValidObjectId(id)) return null;
  await connectDb();

  const [d, activity, invoice] = await Promise.all([
    OrderModel.findById(id).select("-accessTokenHash").lean(),
    orderActivity(id),
    getInvoiceSummary(id),
  ]);
  if (!d) return null;
  const [verifier, creator, liveProducts] = await Promise.all([
    d.verifiedById ? AdminUserModel.findById(d.verifiedById).select("name").lean() : null,
    d.createdById ? AdminUserModel.findById(d.createdById).select("name").lean() : null,
    existingProductIds(d.items.map((i) => i.productId)),
  ]);

  return {
    id: d._id.toString(),
    orderNo: d.orderNo,
    status: d.status,
    locale: d.locale === "ne" ? "ne" : "en",
    customerName: d.customerName,
    mobile: d.mobile,
    email: d.email ?? null,
    country: d.country,
    countryLabel: countryName(d.country, "en"),
    abroad: d.country !== HOME_COUNTRY,
    fulfilment: d.fulfilment,
    address: d.address ?? null,
    city: d.city ?? null,
    region: d.region ?? null,
    postalCode: d.postalCode ?? null,
    preferredDate: d.preferredDate ? formatDay(d.preferredDate) : null,
    notes: d.notes ?? null,
    source: d.source === "WHATSAPP" ? "WHATSAPP" : "WEBSITE",
    createdBy: d.createdById ? (creator?.name ?? "Unknown") : null,
    termsAccepted: Boolean(d.termsAccepted),
    whatsappConsent: Boolean(d.whatsappConsent),
    items: d.items.map((i) => ({
      lineId: i._id.toString(),
      name: i.name,
      unit: i.unit,
      quantity: i.quantity,
      unitPricePaisa: i.unitPricePaisa,
      lineTotalPaisa: i.lineTotalPaisa,
      // Deleted products keep their line on the order but lose the link.
      productId: i.productId && liveProducts.has(i.productId.toString()) ? i.productId.toString() : null,
    })),
    subtotalPaisa: d.subtotalPaisa,
    deliveryChargePaisa: d.deliveryChargePaisa ?? 0,
    deliveryConfirmed: Boolean(d.deliveryConfirmed),
    totalPaisa: d.totalPaisa,
    transactionId: d.transactionId ?? null,
    manualBillNo: d.manualBillNo ?? null,
    verifiedBy: d.verifiedById ? (verifier?.name ?? "Unknown") : null,
    verifiedAt: d.verifiedAt ? d.verifiedAt.toISOString() : null,
    rejectionReason: d.rejectionReason ?? null,
    expiresAt: d.expiresAt ? d.expiresAt.toISOString() : null,
    overdue: isOverdue(d.status, d.expiresAt),
    invoice,
    createdAt: d.createdAt.toISOString(),
    activity,
  };
}
