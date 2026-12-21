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
  /** One number for both WhatsApp and tap-to-call (PRD FR-06). */
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "",
  /** Business email; hidden on the site until set (PRD: TBD). */
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "",
  /**
   * What the contact-page map points at. The exact pin is TBD in the PRD:
   * replace with "lat,lng" coordinates once the client confirms it.
   */
  mapQuery: "Yasodhara Rural Municipality, Kapilvastu, Nepal",
  /** NPR per 1 INR (fixed peg), used only for the approximate INR shown to Indian buyers (FR-19, TBD). */
  inrRate: 1.6,
  /** Hours a domestic QR order waits for payment before it lapses (FR-14 default, TBD). */
  paymentWindowHours: 24,
  /**
   * FR-08: the firm registration number and date are shown (the certificate requires them on signage).
   * Publishing the PAN is still TBD in the PRD, so it stays hidden until the client approves.
   */
  showPan: false,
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
