import "server-only";
import { latinDigits } from "@/lib/validation/common";
import type { Model, Types } from "mongoose";
import { AdminUserModel, AuditLogModel, LEAD_STATUSES } from "@/models";
import type { LeadStatus } from "@/models/enums";

// What quote requests and inquiries have in common in the admin: a status inbox,
// search over contact details, and an activity history kept in the audit log.

export const LEADS_PAGE_SIZE = 50;

/** Which tab is open: one status, or everything. */
export type LeadTab = LeadStatus | "ALL";

export const isLeadTab = (v: unknown): v is LeadTab => v === "ALL" || (LEAD_STATUSES as readonly unknown[]).includes(v);

/** The audit log's name for each kind of lead. */
export type LeadEntity = "QuoteRequest" | "Inquiry";

export type LeadActivity = {
  id: string;
  actor: string;
  /** Present when the status changed. */
  from: LeadStatus | null;
  to: LeadStatus | null;
  note: string | null;
  at: string;
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Matches the reference, name or business, and the phone number however it was typed:
 * "+977 980-1234567" finds the stored 9801234567, "+91 98…" finds +9198….
 */
export function leadSearch(q: string | undefined): Record<string, unknown> {
  const text = q?.trim().slice(0, 80);
  if (!text) return {};
  const re = new RegExp(escapeRegex(text), "i");
  const or: Record<string, unknown>[] = [{ refNo: re }, { name: re }, { businessName: re }];
  const digits = latinDigits(text).replace(/\D/g, "").replace(/^977(?=9)/, "");
  if (digits.length >= 4) or.push({ mobile: new RegExp(escapeRegex(digits)) });
  return { $or: or };
}

/** Clamp a requested page number to what exists. */
export function pageInfo(total: number, requested: number) {
  const pageCount = Math.max(1, Math.ceil(total / LEADS_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(requested) || 1), pageCount);
  return { page, pageCount, skip: (page - 1) * LEADS_PAGE_SIZE };
}

/** Count per status (plus ALL) for the tab labels, within an optional base filter. */
export async function statusCounts(
  // Only aggregate() is used, so any lead model fits.
  model: Pick<Model<unknown>, "aggregate">,
  match: Record<string, unknown> = {},
): Promise<Record<LeadTab, number>> {
  const grouped = await model.aggregate<{ _id: LeadStatus; n: number }>([
    { $match: match },
    { $group: { _id: "$status", n: { $sum: 1 } } },
  ]);
  const counts: Record<LeadTab, number> = { NEW: 0, IN_PROGRESS: 0, HANDLED: 0, ALL: 0 };
  for (const g of grouped) {
    counts[g._id] = g.n;
    counts.ALL += g.n;
  }
  return counts;
}

/** Status changes and notes for one lead, newest first, with the staff member's name. */
export async function leadActivity(entity: LeadEntity, id: string): Promise<LeadActivity[]> {
  const logs = await AuditLogModel.find({ entity, entityId: id }).sort({ createdAt: -1, _id: -1 }).limit(50).lean();
  const names = new Map(
    (
      await AdminUserModel.find({ _id: { $in: logs.map((l) => l.actorId) } })
        .select("name")
        .lean<{ _id: Types.ObjectId; name: string }[]>()
    ).map((u) => [u._id.toString(), u.name]),
  );
  return logs.map((l) => {
    const data = (l.data ?? {}) as { from?: LeadStatus; to?: LeadStatus; note?: string };
    return {
      id: l._id.toString(),
      actor: (l.actorId && names.get(l.actorId.toString())) ?? "Unknown",
      from: data.from ?? null,
      to: data.to ?? null,
      note: data.note ?? null,
      at: l.createdAt.toISOString(),
    };
  });
}
