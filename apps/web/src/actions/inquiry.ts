"use server";

import { connectDb } from "@/lib/db";
import { nextReference } from "@/lib/reference-number";
import { fieldErrors, HONEYPOT_FIELD, type FieldErrors } from "@/lib/validation/common";
import { contactInquirySchema } from "@/lib/validation/inquiry";
import { InquiryModel } from "@/models";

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
    await connectDb();
    const refNo = await nextReference("INQ");
    await InquiryModel.create({ refNo, type: "CONTACT", ...parsed.data });
    return { status: "success", refNo };
  } catch (err) {
    console.error("submitContactInquiry failed", err);
    return { status: "error" };
  }
}
