"use server";

import mongoose from "mongoose";
import { after } from "next/server";
import { connectDb } from "@/lib/db";
import { deliverOutbox, enqueueEmail, enqueueSheetSync } from "@/lib/outbox";
import { nextReference } from "@/lib/reference-number";
import { fieldErrors, HONEYPOT_FIELD, type FieldErrors } from "@/lib/validation/common";
import { contactInquirySchema, tradeInquirySchema } from "@/lib/validation/inquiry";
import { InquiryModel, type Inquiry } from "@/models";

/** Saves the inquiry and its Google Sheet job together (FR-17); returns the reference. */
async function saveInquiry(fields: Omit<Inquiry, "refNo" | "status" | "createdAt" | "sheetSyncedAt">): Promise<string> {
  await connectDb();
  const refNo = await mongoose.connection.transaction(async (session) => {
    const refNo = await nextReference("INQ", session);
    const [inquiry] = await InquiryModel.create([{ ...fields, refNo }], { session });
    await enqueueSheetSync("Inquiry", inquiry._id.toString(), session);
    await enqueueEmail("owner.inquiry", inquiry._id.toString(), session); // FR-10
    return refNo;
  });
  after(deliverOutbox);
  return refNo;
}

export type InquiryFormState =
  | { status: "idle" }
  | { status: "invalid"; errors: FieldErrors }
  | { status: "error" }
  | { status: "success"; refNo: string };

/** FR-06 contact form: validates on the server and stores a CONTACT inquiry with a reference number. */
export async function submitContactInquiry(_prev: InquiryFormState, formData: FormData): Promise<InquiryFormState> {
  // Bots fill every field; pretend success so they don't retry.
  if (formData.get(HONEYPOT_FIELD)) return { status: "success", refNo: "INQ-0000-00-00000" };

  const parsed = contactInquirySchema.safeParse({
    name: formData.get("name") ?? "",
    mobile: formData.get("mobile") ?? "",
    email: formData.get("email") ?? "",
    message: formData.get("message") ?? "",
  });
  if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error.issues) };

  try {
    const refNo = await saveInquiry({ type: "CONTACT", ...parsed.data });
    return { status: "success", refNo };
  } catch (err) {
    console.error("submitContactInquiry failed", err);
    return { status: "error" };
  }
}

/** FR-07 import and export inquiry: stored as a TRADE inquiry with the goods and route in `details`. */
export async function submitTradeInquiry(_prev: InquiryFormState, formData: FormData): Promise<InquiryFormState> {
  if (formData.get(HONEYPOT_FIELD)) return { status: "success", refNo: "INQ-0000-00-00000" };

  const field = (name: string) => formData.get(name) ?? "";
  const parsed = tradeInquirySchema.safeParse({
    name: field("name"),
    businessName: field("businessName"),
    mobile: field("mobile"),
    email: field("email"),
    goods: field("goods"),
    quantity: field("quantity"),
    origin: field("origin"),
    destination: field("destination"),
    message: field("message"),
  });
  if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error.issues) };

  const { goods, quantity, origin, destination, ...contact } = parsed.data;
  try {
    const refNo = await saveInquiry({ type: "TRADE", ...contact, details: { goods, quantity, origin, destination } });
    return { status: "success", refNo };
  } catch (err) {
    console.error("submitTradeInquiry failed", err);
    return { status: "error" };
  }
}
