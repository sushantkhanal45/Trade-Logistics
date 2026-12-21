"use server";

import mongoose, { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { AuditLogModel, LEAD_STATUSES, QuoteRequestModel } from "@/models";

export type QuoteStatusState =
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

const LABELS: Record<(typeof LEAD_STATUSES)[number], string> = {
  NEW: "New",
  IN_PROGRESS: "In progress",
  HANDLED: "Handled",
};

/**
 * Moves a quote request to another status and/or records a note for the team.
 * Both are written to the audit log, which is the request's activity history.
 */
export async function updateQuoteStatus(
  quoteId: string,
  _prev: QuoteStatusState,
  formData: FormData,
): Promise<QuoteStatusState> {
  const admin = await requireAdmin();

  const parsed = input.safeParse({
    from: formData.get("from"),
    to: formData.get("to"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { status: "invalid", message: parsed.error.issues[0]?.message ?? "Check the form." };
  const { from, to, note } = parsed.data;

  if (from === to && !note) return { status: "invalid", message: "Choose a different status or write a note." };
  if (!isValidObjectId(quoteId)) return { status: "error", message: "This request no longer exists." };

  try {
    await connectDb();
    const outcome = await mongoose.connection.transaction(async (session) => {
      // Matching on the old status makes the change conditional: if a colleague moved
      // the request after this page loaded, nothing is written and we say so.
      const res = await QuoteRequestModel.updateOne({ _id: quoteId, status: from }, { $set: { status: to } }, { session });
      if (res.matchedCount === 0) return "conflict" as const;
      await AuditLogModel.create(
        [
          {
            actorId: admin.id,
            action: from === to ? "quote.note" : "quote.status",
            entity: "QuoteRequest",
            entityId: quoteId,
            data: from === to ? { note } : { from, to, ...(note && { note }) },
          },
        ],
        { session },
      );
      return "saved" as const;
    });

    if (outcome === "conflict") {
      const current = await QuoteRequestModel.findById(quoteId).select("status").lean();
      if (!current) return { status: "error", message: "This request no longer exists." };
      revalidatePath("/admin", "layout");
      return {
        status: "error",
        message: `Someone else changed this request to “${LABELS[current.status]}” meanwhile. The page now shows the latest; check it and try again.`,
      };
    }
  } catch (err) {
    console.error("updateQuoteStatus failed", err);
    return { status: "error", message: "Could not save. Please try again." };
  }

  // The list, the dashboard count and this page all change.
  revalidatePath("/admin", "layout");
  return { status: "saved", at: Date.now() };
}
