import { Fraunces, Mukta, Noto_Serif_Devanagari } from "next/font/google";

/** Body text: one family for English and Nepali (Latin + Devanagari). */
export const mukta = Mukta({
  subsets: ["latin", "devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mukta",
  display: "swap",
});

/** Headings (public site): editorial serif for Latin text. */
export const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-fraunces",
  display: "swap",
});

/** Headings (public site): serif for Devanagari, picked up wherever Fraunces has no glyph. */
export const notoSerifDeva = Noto_Serif_Devanagari({
  subsets: ["devanagari"],
  weight: ["500", "600", "700"],
  variable: "--font-noto-serif-deva",
  display: "swap",
});
