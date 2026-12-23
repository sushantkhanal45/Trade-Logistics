"use server";

import mongoose, { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { site } from "@/config/site";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { deliverOutbox, enqueueEmail, enqueueSheetSync } from "@/lib/outbox";
import type { EmailTemplate } from "@/lib/email/messages";
import {
  CANCELLABLE,
  CHARGE_EDITABLE,
  ITEMS_EDITABLE,
  nextStep,
  ORDER_STATUS_LABELS,
  REFUNDABLE,
  VERIFIABLE,
  type OrderStatus,
} from "@/lib/admin/order-workflow";
import { nextReference } from "@/lib/reference-number";
import { paymentDeadline } from "@/lib/payment-window";
import { applyLineEdits, lineEditsSchema, type LineChange } from "@/lib/admin/order-edit";
import { AuditLogModel, InvoiceModel, ORDER_STATUSES, OrderModel } from "@/models";

export type OrderActionState =
  | { status: "idle" }
  | { status: "saved"; at: number; message: string }
  | { status: "invalid"; field?: string; message: string }
  | { status: "error"; message: string };

const NOTE_MAX = 1000;
const note = z.string().trim().max(NOTE_MAX, `Keep it under ${NOTE_MAX} characters.`);
const reason = note.min(1, "Say why, so the team and the buyer know.");
/** Optional fields may be left out of a form altogether. */
const optionalNote = note.default("");

/** Rupees as typed ("1,500" or "1500.50"), stored in paisa. */
const rupees = z
  .string()
  .trim()
  .transform((v) => v.replace(/,/g, ""))
  .pipe(z.string().regex(/^\d{1,9}(\.\d{1,2})?$/, "Enter an amount in rupees, e.g. 1500."))
  .transform((v) => Math.round(Number(v) * 100));

const intents = z.discriminatedUnion("intent", [
  z.object({ intent: z.literal("confirmTotal"), deliveryCharge: rupees, note: optionalNote }),
  z.object({
    intent: z.literal("verifyPayment"),
    transactionId: z.string().trim().min(1, "Enter the transaction ID from the bank statement.").max(60),
    manualBillNo: z.string().trim().max(40).default(""),
    note: optionalNote,
  }),
  z.object({ intent: z.literal("rejectPayment"), reason }),
  z.object({ intent: z.literal("advance"), note: optionalNote }),
  z.object({ intent: z.literal("cancel"), reason }),
  z.object({ intent: z.literal("refund"), reason }),
  z.object({ intent: z.literal("note"), note: note.min(1, "Write a note.") }),
  z.object({ intent: z.literal("reopenPayment"), note: optionalNote }),
  z.object({
    intent: z.literal("editItems"),
    /** The lines as the form shows them, as JSON; lines left out are removed. */
    lines: z.string().max(50_000),
    /** The total the admin was looking at, so a change made meanwhile isn't overwritten. */
    seenTotalPaisa: z.coerce.number().int(),
    reason,
  }),
]);

/**
 * Every staff change to an order (FR-16, FR-19). Each update matches the status the
 * page showed, so a change a colleague made meanwhile is never overwritten, and is
 * written to the audit log in the same transaction.
 */
export async function updateOrder(id: string, _prev: OrderActionState, formData: FormData): Promise<OrderActionState> {
  const admin = await requireAdmin();
  if (!isValidObjectId(id)) return { status: "error", message: "This order no longer exists." };

  const from = z.enum(ORDER_STATUSES).safeParse(formData.get("from"));
  const parsed = intents.safeParse(Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === "string")));
  if (!from.success || !parsed.success) {
    const issue = parsed.success ? undefined : parsed.error.issues[0];
    return { status: "invalid", field: issue?.path[0]?.toString(), message: issue?.message ?? "Reload the page and try again." };
  }
  const input = parsed.data;
  const status = from.data;

  await connectDb();
  const order = await OrderModel.findById(id).select("status fulfilment subtotalPaisa totalPaisa deliveryChargePaisa items email").lean();
  if (!order) return { status: "error", message: "This order no longer exists." };
  if (order.status !== status) return conflict(order.status);

  // What to change, which statuses allow it, and what the audit log records.
  let set: Record<string, unknown> = {};
  let unset: Record<string, 1> = {};
  /** Extra conditions the update must still match (besides the status). */
  let match: Record<string, unknown> = {};
  let allowed: OrderStatus[];
  let to: OrderStatus = status;
  let data: Record<string, unknown> = {};
  let done: string;

  switch (input.intent) {
    case "confirmTotal": {
      allowed = CHARGE_EDITABLE;
      to = status === "AWAITING_CONFIRMATION" ? "PENDING_PAYMENT" : status;
      const total = order.subtotalPaisa + input.deliveryCharge;
      set = { deliveryChargePaisa: input.deliveryCharge, deliveryConfirmed: true, totalPaisa: total };
      // A foreign buyer is asked to pay now, so their payment window starts now.
      if (to !== status) set.expiresAt = paymentDeadline();
      data = { deliveryChargePaisa: input.deliveryCharge, totalPaisa: total, ...(input.note && { note: input.note }) };
      done = to !== status ? "Total confirmed. The buyer can now pay; send them the payment request." : "Charges updated.";
      break;
    }
    case "verifyPayment":
      allowed = VERIFIABLE;
      to = "PAYMENT_VERIFIED";
      set = { transactionId: input.transactionId, verifiedById: admin.id, verifiedAt: new Date(), ...(input.manualBillNo && { manualBillNo: input.manualBillNo }) };
      unset = { rejectionReason: 1, expiresAt: 1 };
      // The invoice copies this total: refuse if the items were corrected since it was read.
      match = { totalPaisa: order.totalPaisa };
      data = { transactionId: input.transactionId, ...(input.note && { note: input.note }) };
      done = "Payment confirmed.";
      break;
    case "rejectPayment":
      allowed = ["PAYMENT_SUBMITTED"];
      to = "PENDING_PAYMENT";
      set = { rejectionReason: input.reason };
      unset = { transactionId: 1 };
      data = { reason: input.reason };
      done = "The buyer will see your reason on their order page and can send the ID again.";
      break;
    case "advance": {
      const next = nextStep(status, order.fulfilment);
      if (!next) return { status: "error", message: "This order has no next step." };
      allowed = [status];
      to = next;
      data = input.note ? { note: input.note } : {};
      done = `Moved to ${ORDER_STATUS_LABELS[next]}.`;
      break;
    }
    case "cancel":
      allowed = CANCELLABLE;
      to = "CANCELLED";
      unset = { expiresAt: 1 };
      data = { reason: input.reason };
      done = "Order cancelled.";
      break;
    case "refund":
      allowed = REFUNDABLE;
      to = "REFUNDED";
      data = { reason: input.reason };
      done = "Order marked refunded.";
      break;
    case "reopenPayment":
      // Past the deadline the buyer no longer sees the QR; this shows it again.
      allowed = ["PENDING_PAYMENT"];
      set = { expiresAt: paymentDeadline() };
      data = { hours: site.paymentWindowHours, ...(input.note && { note: input.note }) };
      done = `The buyer has ${site.paymentWindowHours} more hours to pay and sees the QR again. Let them know on WhatsApp.`;
      break;
    case "note":
      allowed = [...ORDER_STATUSES];
      data = { note: input.note };
      done = "Note added.";
      break;
    case "editItems": {
      allowed = ITEMS_EDITABLE;
      if (input.seenTotalPaisa !== order.totalPaisa) return changedMeanwhile();
      let edits;
      try {
        edits = lineEditsSchema.safeParse(JSON.parse(input.lines));
      } catch {
        return { status: "error", message: "Could not read the items. Reload the page and try again." };
      }
      if (!edits.success) return { status: "invalid", field: "lines", message: edits.error.issues[0]?.message ?? "Check the items." };
      const current = order.items.map((i) => ({
        lineId: i._id.toString(),
        name: i.name,
        unit: i.unit,
        quantity: i.quantity,
        unitPricePaisa: i.unitPricePaisa,
      }));
      const result = applyLineEdits(current, edits.data);
      if (!result.ok) return { status: "invalid", field: "lines", message: result.message };

      const total = result.subtotalPaisa + (order.deliveryChargePaisa ?? 0);
      const byId = new Map(order.items.map((i) => [i._id.toString(), i]));
      set = {
        // Each line keeps its id and product link; only quantity, price and total change.
        items: result.lines.map((l) => ({
          ...byId.get(l.lineId),
          quantity: l.quantity,
          unitPricePaisa: l.unitPricePaisa,
          lineTotalPaisa: l.lineTotalPaisa,
        })),
        subtotalPaisa: result.subtotalPaisa,
        totalPaisa: total,
      };
      match = { totalPaisa: order.totalPaisa };
      data = { changes: result.changes satisfies LineChange[], subtotalPaisa: result.subtotalPaisa, totalPaisa: total, reason: input.reason };
      done =
        status === "PAYMENT_SUBMITTED"
          ? "Items corrected. The buyer already sent a payment: check it matches the new total before you confirm it."
          : "Items corrected. The buyer sees the new total on their order page.";
      break;
    }
  }

  if (!allowed.includes(status)) {
    return { status: "error", message: `Not possible while the order is “${ORDER_STATUS_LABELS[status]}”.` };
  }
  if (to !== status) set.status = to;

  /** The buyer email this change sends, if any. */
  const buyerEmail: EmailTemplate | null =
    input.intent === "verifyPayment"
      ? "buyer.invoice"
      : input.intent === "rejectPayment"
        ? "buyer.paymentRejected"
        : input.intent === "confirmTotal" && to !== status
          ? "buyer.totalConfirmed"
          : null;

  try {
    let invoiceNo: string | null = null;
    const outcome = await mongoose.connection.transaction(async (session) => {
      invoiceNo = null; // the callback is retried on transient errors
      if (Object.keys(set).length || Object.keys(unset).length) {
        const res = await OrderModel.updateOne(
          { _id: id, status, ...match },
          { ...(Object.keys(set).length && { $set: set }), ...(Object.keys(unset).length && { $unset: unset }) },
          { session },
        );
        if (res.matchedCount === 0) return "conflict" as const;
      }
      // FR-18: the invoice is issued with the payment, in the same transaction, so a
      // failure leaves neither and the invoice counter has no gaps.
      if (input.intent === "verifyPayment") {
        invoiceNo = await nextReference("INV", session);
        await InvoiceModel.create([{ invoiceNo, orderId: id, totalPaisa: order.totalPaisa }], { session });
      }
      // A refunded order's invoice is cancelled, never edited or deleted.
      if (input.intent === "refund") {
        await InvoiceModel.updateOne({ orderId: id, status: "ISSUED" }, { $set: { status: "CANCELLED", cancelReason: input.reason } }, { session });
      }
      await AuditLogModel.create(
        [
          {
            actorId: admin.id,
            action: input.intent === "advance" ? "order.status" : `order.${kebab(input.intent)}`,
            entity: "Order",
            entityId: id,
            data: { ...(to !== status && { from: status, to }), ...data, ...(invoiceNo && { invoiceNo }) },
          },
        ],
        { session },
      );
      // FR-17: status, verifier, invoice and bill numbers are written back to the order's row.
      await enqueueSheetSync("Order", id, session);
      // FR-10: a buyer who gave an email hears of the steps that need them, in the same transaction.
      if (buyerEmail && order.email) await enqueueEmail(buyerEmail, id, session);
      return "saved" as const;
    });

    if (outcome === "conflict") {
      const current = await OrderModel.findById(id).select("status").lean();
      if (!current) return { status: "error", message: "This order no longer exists." };
      return current.status === status ? changedMeanwhile() : conflict(current.status);
    }
    if (invoiceNo) done = `Payment confirmed. Invoice ${invoiceNo} issued.`;
  } catch (err) {
    console.error("updateOrder failed", err);
    return { status: "error", message: "Could not save. Please try again." };
  }

  after(deliverOutbox);
  // The list, the dashboard tile and this page all change.
  revalidatePath("/admin", "layout");
  return { status: "saved", at: Date.now(), message: done };
}

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function changedMeanwhile(): OrderActionState {
  revalidatePath("/admin", "layout");
  return { status: "error", message: "Someone else changed this order meanwhile. The page now shows the latest; check it and try again." };
}

function conflict(current: OrderStatus): OrderActionState {
  revalidatePath("/admin", "layout");
  return {
    status: "error",
    message: `Someone else changed this order to “${ORDER_STATUS_LABELS[current]}” meanwhile. The page now shows the latest; check it and try again.`,
  };
}
