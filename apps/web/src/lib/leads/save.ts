import "server-only";
import mongoose from "mongoose";
import { after } from "next/server";
import { connectDb } from "@/lib/db";
import { deliverOutbox, enqueueEmail, enqueueSheetSync } from "@/lib/outbox";
import { nextReference } from "@/lib/reference-number";
import { InquiryModel, type Inquiry } from "@/models";

// Saving what the contact form sends. Each enquiry is stored together with its Google
// Sheet job and owner email (FR-10, FR-17); both are delivered after the response and
// retried later if Google or the mail service is unreachable.

/** A contact-form enquiry, typed by its topic (FR-03, FR-06, FR-07). Returns the reference number. */
export async function saveInquiry(
  fields: Omit<Inquiry, "refNo" | "status" | "createdAt" | "sheetSyncedAt">,
): Promise<string> {
  await connectDb();
  const refNo = await mongoose.connection.transaction(async (session) => {
    const refNo = await nextReference("INQ", session);
    const [inquiry] = await InquiryModel.create([{ ...fields, refNo }], { session });
    await enqueueSheetSync("Inquiry", inquiry._id.toString(), session);
    await enqueueEmail("owner.inquiry", inquiry._id.toString(), session);
    return refNo;
  });
  after(deliverOutbox);
  return refNo;
}
