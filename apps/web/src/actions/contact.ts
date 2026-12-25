"use server";

import { headers } from "next/headers";
import { allowContact, connectionOf } from "@/lib/leads/limit";
import { saveInquiry } from "@/lib/leads/save";
import { fieldErrors, HONEYPOT_FIELD, type FieldErrors } from "@/lib/validation/common";
import { contactSchema, isContactTopic, TOPIC_INQUIRY_TYPE } from "@/lib/validation/contact";

export type ContactFormState =
  | { status: "idle" }
  | { status: "invalid"; errors: FieldErrors }
  | { status: "tooMany" }
  | { status: "error" }
  | { status: "success"; refNo: string };

/**
 * The contact form. Validates again on the server, then saves one enquiry whose type is the
 * chosen topic, so the owner sees what it is about in admin, the email and the sheet.
 */
export async function submitContact(_prev: ContactFormState, formData: FormData): Promise<ContactFormState> {
  // Bots fill every field; pretend success so they don't retry.
  if (formData.get(HONEYPOT_FIELD)) return { status: "success", refNo: "INQ-0000-00-00000" };

  const field = (name: string) => formData.get(name) ?? "";
  const parsed = contactSchema.safeParse({
    topic: isContactTopic(field("topic")) ? field("topic") : undefined,
    name: field("name"),
    mobile: field("mobile"),
    email: field("email"),
    message: field("message"),
  });
  if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error.issues) };

  const { topic, ...contact } = parsed.data;
  try {
    if (!(await allowContact(contact.mobile, connectionOf(await headers())))) return { status: "tooMany" };
    return { status: "success", refNo: await saveInquiry({ type: TOPIC_INQUIRY_TYPE[topic], ...contact }) };
  } catch (err) {
    console.error("submitContact failed", err);
    return { status: "error" };
  }
}
