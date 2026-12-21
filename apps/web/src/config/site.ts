/**
 * Business details from the registration certificates (see PRD).
 * Contact number is NOT set: the only number on the certificates belongs to
 * the government office that issued them. Set NEXT_PUBLIC_WHATSAPP_NUMBER
 * (international format, digits only, e.g. 97798XXXXXXXX) once the client gives it.
 */
export const site = {
  name: {
    en: "Pawan International Trade and Logistics",
    ne: "पवन इन्टरनेशनल ट्रेड एण्ड लजिस्टिक्स",
  },
  shortName: "Pawan Trade",
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "",
  /** Publishing PAN / registration numbers is still TBD in the PRD. */
  showRegistrationNumbers: false,
  pan: "625403396",
  firmRegistration: "54879/083/084/2083/08/15",
} as const;

export const categorySlugs = [
  "grocery",
  "fruits-vegetables",
  "construction",
  "electrical",
  "textiles",
  "stationery",
  "machinery",
  "fuel-coal",
] as const;

export type CategorySlug = (typeof categorySlugs)[number];
