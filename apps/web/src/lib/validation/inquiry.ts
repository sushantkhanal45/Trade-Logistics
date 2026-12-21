import { z } from "zod";
import { nepalMobile, optionalEmail, requiredText } from "./common";

/** FR-06 contact form. Trade inquiries (FR-07) will extend this with goods, quantity and route. */
export const contactInquirySchema = z.object({
  name: requiredText(80),
  mobile: nepalMobile,
  email: optionalEmail,
  message: requiredText(1000),
});

export type ContactInquiryInput = z.input<typeof contactInquirySchema>;
