import "server-only";
import { isValidObjectId, type Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { AdminUserModel, AuditLogModel, LEAD_STATUSES, QuoteRequestModel } from "@/models";
import type { LeadStatus } from "@/models/enums";
import { formatQuantity } from "./format";

// Quote requests (FR-03) as staff see them. Never cached, and every export checks the session.

export const QUOTES_PAGE_SIZE = 50;

/** Which tab is open: one status, or everything. */
export type QuoteTab = LeadStatus | "ALL";

export const isQuoteTab = (v: unknown): v is QuoteTab =>
  v === "ALL" || (LEAD_STATUSES as readonly unknown[]).includes(v);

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
  counts: Record<QuoteTab, number>;
};

export type QuoteItem = { name: string; quantity: number; unit: string; productId: string | null };

export type QuoteActivity = {
  id: string;
  actor: string;
  /** Present when the status changed. */
  from: LeadStatus | null;
  to: LeadStatus | null;
  note: string | null;
  at: string;
};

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
  activity: QuoteActivity[];
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const describeItem = (i: { name: string; quantity: number; unit: string }) => `${i.name} · ${formatQuantity(i.quantity, i.unit)}`;

/**
 * Search matches the reference, name or business, and the mobile number however it
 * was typed: "+977 980-1234567" finds the stored 9801234567.
 */
function searchQuery(q: string): Record<string, unknown> | null {
  const text = q.trim().slice(0, 80);
  if (!text) return null;
  const re = new RegExp(escapeRegex(text), "i");
  const or: Record<string, unknown>[] = [{ refNo: re }, { name: re }, { businessName: re }];
  const digits = text.replace(/\D/g, "").replace(/^977(?=9)/, "");
  if (digits.length >= 4) or.push({ mobile: new RegExp(escapeRegex(digits)) });
  return { $or: or };
}

export async function listQuotes(tab: QuoteTab, q: string | undefined, requestedPage = 1): Promise<QuoteList> {
  await requireAdmin();
  await connectDb();

  const query: Record<string, unknown> = { ...searchQuery(q ?? "") };
  if (tab !== "ALL") query.status = tab;

  const [total, grouped] = await Promise.all([
    QuoteRequestModel.countDocuments(query),
    QuoteRequestModel.aggregate<{ _id: LeadStatus; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / QUOTES_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(requestedPage) || 1), pageCount);

  const docs = await QuoteRequestModel.find(query)
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * QUOTES_PAGE_SIZE)
    .limit(QUOTES_PAGE_SIZE)
    .select("refNo name businessName mobile items status createdAt")
    .lean();

  const counts: Record<QuoteTab, number> = { NEW: 0, IN_PROGRESS: 0, HANDLED: 0, ALL: 0 };
  for (const g of grouped) {
    counts[g._id] = g.n;
    counts.ALL += g.n;
  }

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

  const [d, logs] = await Promise.all([
    QuoteRequestModel.findById(id).lean(),
    AuditLogModel.find({ entity: "QuoteRequest", entityId: id }).sort({ createdAt: -1, _id: -1 }).limit(50).lean(),
  ]);
  if (!d) return null;

  const names = new Map(
    (
      await AdminUserModel.find({ _id: { $in: logs.map((l) => l.actorId) } })
        .select("name")
        .lean<{ _id: Types.ObjectId; name: string }[]>()
    ).map((u) => [u._id.toString(), u.name]),
  );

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
      productId: i.productId ? i.productId.toString() : null,
    })),
    status: d.status,
    createdAt: d.createdAt.toISOString(),
    activity: logs.map((l) => {
      const data = (l.data ?? {}) as { from?: LeadStatus; to?: LeadStatus; note?: string };
      return {
        id: l._id.toString(),
        actor: (l.actorId && names.get(l.actorId.toString())) ?? "Former staff",
        from: data.from ?? null,
        to: data.to ?? null,
        note: data.note ?? null,
        at: l.createdAt.toISOString(),
      };
    }),
  };
}
