"use server";

import { z } from "zod";
import mongoose from "mongoose";
import { after } from "next/server";
import { connectDb } from "@/lib/db";
import { deliverOutbox, enqueueEmail, enqueuePush, enqueueSheetSync } from "@/lib/outbox";
import { paymentAlertKey } from "@/lib/admin/alert-text";
import { hashToken } from "@/lib/order";
import { requiredText } from "@/lib/validation/common";
import { OrderModel } from "@/models";

export type PaymentRefState =
  | { status: "idle" }
  | { status: "invalid" }
  | { status: "notPayable" }
  | { status: "error" }
  | { status: "success" };

const input = z.object({
  orderNo: z.string().regex(/^PITL-\d{4}-\d{2}-\d{5}$/),
  token: z.string().min(20).max(64),
  transactionId: requiredText(60),
});

/**
 * FR-14: after paying by QR the buyer gives the transaction ID. This only records it;
 * the order is "Payment submitted" until the admin sees the money in the account.
 */
export async function submitPaymentReference(_prev: PaymentRefState, formData: FormData): Promise<PaymentRefState> {
  const parsed = input.safeParse({
    orderNo: formData.get("orderNo") ?? "",
    token: formData.get("token") ?? "",
    transactionId: formData.get("transactionId") ?? "",
  });
  if (!parsed.success) return { status: "invalid" };
  const { orderNo, token, transactionId } = parsed.data;

  try {
    await connectDb();
    const updated = await mongoose.connection.transaction(async (session) => {
      const reportedAt = new Date();
      const order = await OrderModel.findOneAndUpdate(
        { orderNo, accessTokenHash: hashToken(token), status: "PENDING_PAYMENT" },
        { $set: { transactionId, status: "PAYMENT_SUBMITTED", paymentReportedAt: reportedAt }, $unset: { rejectionReason: 1 } },
        { session },
      );
      if (order) {
        await enqueuePush(paymentAlertKey(order._id.toString(), reportedAt), session); // FR-10: to the owner's devices
        await enqueueSheetSync("Order", order._id.toString(), session); // FR-17: transaction ID in the row
        await enqueueEmail("owner.payment", order._id.toString(), session); // FR-10: a payment to check
      }
      return order !== null;
    });
    if (updated) after(deliverOutbox);
    return updated ? { status: "success" } : { status: "notPayable" };
  } catch (err) {
    console.error("submitPaymentReference failed", err);
    return { status: "error" };
  }
}
