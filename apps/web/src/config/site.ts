/**
 * Business details from the registration certificates (see PRD).
 * Phone and WhatsApp numbers are not here: the owner sets them in Admin → Settings
 * (lib/contact.ts), so a new number needs no redeploy.
 */
export const site = {
  name: {
    en: "Pawan International Trade and Logistics",
    ne: "पवन इन्टरनेशनल ट्रेड एण्ड लजिस्टिक्स",
  },
  shortName: "Pawan Trade",
  /**
   * Registered address in parts, for search engines (structured data). The footer and
   * contact page show the one-line version from the dictionaries (footer.address).
   */
  address: {
    street: { en: "Yasodhara Rural Municipality-5", ne: "यसोधरा गाउँपालिका-५" },
    locality: { en: "Kapilvastu", ne: "कपिलवस्तु" },
    region: { en: "Lumbini Province", ne: "लुम्बिनी प्रदेश" },
    country: "NP",
  },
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
