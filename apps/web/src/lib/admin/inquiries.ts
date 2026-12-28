import "server-only";
import { isValidObjectId } from "mongoose";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { INQUIRY_TYPES, InquiryModel } from "@/models";
import type { LeadStatus } from "@/models/enums";
import { deletionWarning } from "./enquiry-expiry";
import { leadActivity, leadSearch, pageInfo, statusCounts, type LeadActivity, type LeadTab } from "./leads";

// Contact messages (FR-06) and import/export inquiries (FR-07) as staff see them.

export type InquiryType = (typeof INQUIRY_TYPES)[number];

export const isInquiryType = (v: unknown): v is InquiryType => (INQUIRY_TYPES as readonly unknown[]).includes(v);

/** The contact-form topic each type stands for, as staff see it. */
export const INQUIRY_TYPE_LABELS: Record<InquiryType, string> = {
  BUYING: "Buying products",
  TRADE: "Import & export",
  CONTACT: "Something else",
};

export type TradeDetails = { goods: string | null; quantity: string | null; origin: string | null; destination: string | null };

export type InquiryRow = {
  id: string;
  refNo: string;
  type: InquiryType;
  name: string;
  businessName: string | null;
  mobile: string;
  /** Trade: goods and route. Contact: the start of the message. */
  summary: string;
  status: LeadStatus;
  createdAt: string;
  /** Set in its last month: how soon it is deleted. */
  deletion: string | null;
};

export type InquiryList = {
  rows: InquiryRow[];
  total: number;
  page: number;
  pageCount: number;
  /** Per status within the chosen type, ignoring the search. */
  counts: Record<LeadTab, number>;
};

export type InquiryDetail = {
  id: string;
  refNo: string;
  type: InquiryType;
  name: string;
  businessName: string | null;
  mobile: string;
  email: string | null;
  message: string;
  details: TradeDetails | null;
  status: LeadStatus;
  createdAt: string;
  activity: LeadActivity[];
};

const SUMMARY_LENGTH = 90;

function summarise(type: InquiryType, message: string, details?: { goods?: string | null; origin?: string | null; destination?: string | null } | null) {
  if (type === "TRADE" && details?.goods) {
    const route = [details.origin, details.destination].filter(Boolean).join(" → ");
    return route ? `${details.goods} · ${route}` : details.goods;
  }
  const flat = message.replace(/\s+/g, " ").trim();
  return flat.length > SUMMARY_LENGTH ? `${flat.slice(0, SUMMARY_LENGTH - 1).trimEnd()}…` : flat;
}

export async function listInquiries(
  tab: LeadTab,
  type: InquiryType | undefined,
  q: string | undefined,
  requestedPage: number,
  pageSize: number,
): Promise<InquiryList> {
  await requireAdmin();
  await connectDb();

  const base: Record<string, unknown> = type ? { type } : {};
  const query: Record<string, unknown> = { ...base, ...leadSearch(q) };
  if (tab !== "ALL") query.status = tab;

  const [total, counts] = await Promise.all([InquiryModel.countDocuments(query), statusCounts(InquiryModel, base)]);
  const { page, pageCount, skip } = pageInfo(total, requestedPage, pageSize);

  const docs = await InquiryModel.find(query)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(pageSize)
    .select("refNo type name businessName mobile message details status createdAt")
    .lean();

  const rows = docs.map((d) => ({
    id: d._id.toString(),
    refNo: d.refNo,
    type: d.type,
    name: d.name,
    businessName: d.businessName ?? null,
    mobile: d.mobile,
    summary: summarise(d.type, d.message, d.details),
    status: d.status,
    createdAt: d.createdAt.toISOString(),
    deletion: deletionWarning(d.createdAt),
  }));
  return { rows, total, page, pageCount, counts };
}

export async function getInquiry(id: string): Promise<InquiryDetail | null> {
  await requireAdmin();
  if (!isValidObjectId(id)) return null;
  await connectDb();

  const [d, activity] = await Promise.all([InquiryModel.findById(id).lean(), leadActivity("Inquiry", id)]);
  if (!d) return null;

  return {
    id: d._id.toString(),
    refNo: d.refNo,
    type: d.type,
    name: d.name,
    businessName: d.businessName ?? null,
    mobile: d.mobile,
    email: d.email ?? null,
    message: d.message,
    details:
      d.type === "TRADE"
        ? {
            goods: d.details?.goods ?? null,
            quantity: d.details?.quantity ?? null,
            origin: d.details?.origin ?? null,
            destination: d.details?.destination ?? null,
          }
        : null,
    status: d.status,
    createdAt: d.createdAt.toISOString(),
    activity,
  };
}
