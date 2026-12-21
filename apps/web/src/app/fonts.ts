import { Mukta } from "next/font/google";

/** One family for English and Nepali (Latin + Devanagari). */
export const mukta = Mukta({
  subsets: ["latin", "devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mukta",
  display: "swap",
});
