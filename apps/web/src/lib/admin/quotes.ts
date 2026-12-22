import "server-only";
import { isValidObjectId } from "mongoose";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { QuoteRequestModel } from "@/models";
import type { LeadStatus } from "@/models/enums";
import { formatQuantity } from "./format";
import { existingProductIds } from "./products";
import { leadActivity, leadSearch, LEADS_PAGE_SIZE, pageInfo, statusCounts, type LeadActivity, type LeadTab } from "./leads";

// Quote requests (FR-03) as staff see them. Never cached, and every export checks the session.

export type QuoteRow = {
  id: string;
  refNo: string;
  name: string;
  businessName: string | null;
  mobile: string;
  /** e.g. "Basmati rice · 50 kg" for the first line; the rest are counted. */
  firstItem: string;
  moreItems: number;
  status: LeadStatus;
  createdAt: string;
};

export type QuoteList = {
  rows: QuoteRow[];
  total: number;
  page: number;
  pageCount: number;
  /** Requests per status, ignoring the search, for the tab labels. */
  counts: Record<LeadTab, number>;
};

export type QuoteItem = { name: string; quantity: number; unit: string; productId: string | null };

export type QuoteDetail = {
  id: string;
  refNo: string;
  name: string;
  businessName: string | null;
  mobile: string;
  email: string | null;
  deliveryLocation: string | null;
  message: string | null;
  items: QuoteItem[];
  status: LeadStatus;
  createdAt: string;
  activity: LeadActivity[];
};

const describeItem = (i: { name: string; quantity: number; unit: string }) => `${i.name} · ${formatQuantity(i.quantity, i.unit)}`;

export async function listQuotes(tab: LeadTab, q: string | undefined, requestedPage = 1): Promise<QuoteList> {
  await requireAdmin();
  await connectDb();

  const query: Record<string, unknown> = leadSearch(q);
  if (tab !== "ALL") query.status = tab;

  const [total, counts] = await Promise.all([QuoteRequestModel.countDocuments(query), statusCounts(QuoteRequestModel)]);
  const { page, pageCount, skip } = pageInfo(total, requestedPage);

  const docs = await QuoteRequestModel.find(query)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(LEADS_PAGE_SIZE)
    .select("refNo name businessName mobile items status createdAt")
    .lean();

  const rows = docs.map((d) => ({
    id: d._id.toString(),
    refNo: d.refNo,
    name: d.name,
    businessName: d.businessName ?? null,
    mobile: d.mobile,
    firstItem: d.items[0] ? describeItem(d.items[0]) : "—",
    moreItems: Math.max(0, d.items.length - 1),
    status: d.status,
    createdAt: d.createdAt.toISOString(),
  }));
  return { rows, total, page, pageCount, counts };
}

export async function getQuote(id: string): Promise<QuoteDetail | null> {
  await requireAdmin();
  if (!isValidObjectId(id)) return null;
  await connectDb();

  const [d, activity] = await Promise.all([QuoteRequestModel.findById(id).lean(), leadActivity("QuoteRequest", id)]);
  if (!d) return null;
  const liveProducts = await existingProductIds(d.items.map((i) => i.productId));

  return {
    id: d._id.toString(),
    refNo: d.refNo,
    name: d.name,
    businessName: d.businessName ?? null,
    mobile: d.mobile,
    email: d.email ?? null,
    deliveryLocation: d.deliveryLocation ?? null,
    message: d.message ?? null,
    items: d.items.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      unit: i.unit,
      productId: i.productId && liveProducts.has(i.productId.toString()) ? i.productId.toString() : null,
    })),
    status: d.status,
    createdAt: d.createdAt.toISOString(),
    activity,
  };
}
