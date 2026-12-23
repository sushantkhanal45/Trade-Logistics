import { z } from "zod";
import { internationalPhone, optionalEmail, requiredText } from "./common";

/** The contact form's "What is this about?" choices. */
export const CONTACT_TOPICS = ["buying", "trade", "other"] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export const isContactTopic = (v: unknown): v is ContactTopic =>
  typeof v === "string" && (CONTACT_TOPICS as readonly string[]).includes(v);

/** The enquiry type each topic is saved as. */
export const TOPIC_INQUIRY_TYPE = { buying: "BUYING", trade: "TRADE", other: "CONTACT" } as const;

/**
 * One form for every topic (FR-03, FR-06 and FR-07 in one): the topic, a message and how
 * to reach the sender. Any country's number is accepted, for import and export partners.
 */
export const contactSchema = z.object({
  topic: z.enum(CONTACT_TOPICS, { error: "required" }),
  name: requiredText(80),
  mobile: internationalPhone,
  email: optionalEmail,
  message: requiredText(1000),
});

export type ContactInput = z.input<typeof contactSchema>;
