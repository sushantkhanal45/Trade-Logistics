"use server";

import mongoose, { isValidObjectId, type Model } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { deliverOutbox, enqueueSheetSync } from "@/lib/outbox";
import type { LeadEntity } from "@/lib/admin/leads";
import { AuditLogModel, InquiryModel, LEAD_STATUSES } from "@/models";
import { LEAD_STATUS_LABELS, type LeadStatus } from "@/models/enums";

export type LeadStatusState =
  | { status: "idle" }
  | { status: "saved"; at: number }
  | { status: "invalid"; message: string }
  | { status: "error"; message: string };

const NOTE_MAX = 1000;

const input = z.object({
  /** The status the page showed, so a change made meanwhile by someone else is not overwritten. */
  from: z.enum(LEAD_STATUSES),
  to: z.enum(LEAD_STATUSES),
  note: z.string().trim().max(NOTE_MAX, `Keep the note under ${NOTE_MAX} characters.`),
});


const TARGETS: Record<LeadEntity, { model: Model<{ status: LeadStatus }>; action: string; noun: string }> = {
  Inquiry: { model: InquiryModel as Model<{ status: LeadStatus }>, action: "inquiry", noun: "enquiry" },
};

/**
 * Moves an inquiry to another status and/or records a note for the team.
 * Both are written to the audit log, which is the lead's activity history.
 */
export async function updateLeadStatus(
  entity: LeadEntity,
  id: string,
  _prev: LeadStatusState,
  formData: FormData,
): Promise<LeadStatusState> {
  const admin = await requireAdmin();
  const target = TARGETS[entity];
  if (!target) return { status: "error", message: "Unknown record type." };

  const parsed = input.safeParse({
    from: formData.get("from"),
    to: formData.get("to"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { status: "invalid", message: parsed.error.issues[0]?.message ?? "Check the form." };
  const { from, to, note } = parsed.data;

  if (from === to && !note) return { status: "invalid", message: "Choose a different status or write a note." };
  if (!isValidObjectId(id)) return { status: "error", message: `This ${target.noun} no longer exists.` };

  try {
    await connectDb();
    const outcome = await mongoose.connection.transaction(async (session) => {
      // Matching on the old status makes the change conditional: if a colleague moved
      // it after this page loaded, nothing is written and we say so.
      const res = await target.model.updateOne({ _id: id, status: from }, { $set: { status: to } }, { session });
      if (res.matchedCount === 0) return "conflict" as const;
      await AuditLogModel.create(
        [
          {
            actorId: admin.id,
            action: `${target.action}.${from === to ? "note" : "status"}`,
            entity,
            entityId: id,
            data: from === to ? { note } : { from, to, ...(note && { note }) },
          },
        ],
        { session },
      );
      // The sheet row shows the status, not notes.
      if (from !== to) await enqueueSheetSync(entity, id, session);
      return "saved" as const;
    });

    if (outcome === "conflict") {
      const current = await target.model.findById(id).select("status").lean();
      if (!current) return { status: "error", message: `This ${target.noun} no longer exists.` };
      revalidatePath("/admin", "layout");
      return {
        status: "error",
        message: `Someone else changed this ${target.noun} to “${LEAD_STATUS_LABELS[current.status]}” meanwhile. The page now shows the latest; check it and try again.`,
      };
    }
  } catch (err) {
    console.error("updateLeadStatus failed", err);
    return { status: "error", message: "Could not save. Please try again." };
  }

  if (from !== to) after(deliverOutbox);
  // The list, the dashboard counts and this page all change.
  revalidatePath("/admin", "layout");
  return { status: "saved", at: Date.now() };
}

export type DeleteInquiryState = { status: "idle" } | { status: "error"; message: string };

/**
 * Deletes an enquiry for good, with the team's notes on it: for spam, or when a sender asks.
 * The log keeps only the reference number. A row already in the Google Sheet stays there.
 */
export async function deleteInquiry(id: string): Promise<DeleteInquiryState> {
  const admin = await requireAdmin();
  const gone = { status: "error", message: "This enquiry no longer exists." } as const;
  if (!isValidObjectId(id)) return gone;

  try {
    await connectDb();
    const deleted = await mongoose.connection.transaction(async (session) => {
      const inquiry = await InquiryModel.findOneAndDelete({ _id: id }, { session }).lean();
      if (!inquiry) return false;
      await AuditLogModel.deleteMany({ entity: "Inquiry", entityId: id }, { session });
      await AuditLogModel.create(
        [{ actorId: admin.id, action: "inquiry.delete", entity: "Inquiry", entityId: id, data: { refNo: inquiry.refNo } }],
        { session },
      );
      return true;
    });
    if (!deleted) return gone;
  } catch (err) {
    console.error("deleteInquiry failed", err);
    return { status: "error", message: "Could not delete. Please try again." };
  }

  revalidatePath("/admin", "layout");
  redirect("/admin/enquiries?deleted=1");
}
