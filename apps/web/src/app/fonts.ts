import { Mukta, Plus_Jakarta_Sans } from "next/font/google";

/** Body and Nepali text: one family for English and Nepali (Latin + Devanagari). */
export const mukta = Mukta({
  subsets: ["latin", "devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mukta",
  display: "swap",
});

/**
 * Public site: geometric sans for Latin text and headings. It has no Devanagari, so Nepali
 * characters fall through to Mukta in the same font stack.
 */
export const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});
