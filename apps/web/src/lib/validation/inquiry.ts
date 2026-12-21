import { z } from "zod";
import { internationalPhone, nepalMobile, optionalEmail, optionalText, requiredText } from "./common";

/** FR-06 contact form. */
export const contactInquirySchema = z.object({
  name: requiredText(80),
  mobile: nepalMobile,
  email: optionalEmail,
  message: requiredText(1000),
});

/** FR-07 import and export inquiry from Indian and overseas partners. */
export const tradeInquirySchema = z.object({
  name: requiredText(80),
  businessName: optionalText(120),
  mobile: internationalPhone,
  email: optionalEmail,
  goods: requiredText(160),
  quantity: requiredText(80),
  origin: requiredText(80),
  destination: requiredText(80),
  message: requiredText(1000),
});

export type ContactInquiryInput = z.input<typeof contactInquirySchema>;
export type TradeInquiryInput = z.input<typeof tradeInquirySchema>;
