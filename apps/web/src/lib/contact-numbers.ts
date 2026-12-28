import { z } from "zod";

/**
 * The business's phone and WhatsApp numbers, edited in Admin → Settings.
 * Plain functions with no database access, so the admin form can use them too.
 *
 * The first number in the list is the main one: every pre-filled WhatsApp message
 * (floating button, product, quote, order) goes to it, so orders reach one chat
 * and one person checks payments. The others are listed on the contact page.
 */
export type ContactNumber = {
  /** Digits only, with the country code, e.g. 9779812345678. */
  number: string;
  /** What the number is for ("Sales", "India orders"); optional. */
  labelEn?: string;
  /** The same label in Nepali; the Nepali pages fall back to the English one. */
  labelNe?: string;
  whatsapp: boolean;
  call: boolean;
};

/** Up to three: every number that takes calls fits in the header's top bar on a computer. */
export const CONTACT_MAX_NUMBERS = 3;

/**
 * Accepts the ways people type a number ("+977 981-2345678", "00977 9812345678")
 * and returns digits with the country code, or null. A number without a country
 * code is refused rather than guessed: a 10-digit 98… number can be Nepali or Indian.
 */
export function normalizeNumber(input: string): string | null {
  const trimmed = input.trim();
  if (!/^(\+|00)?[\d\s().-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, "").replace(/^00/, "");
  // Without + or 00, only a full Nepali (977 + 10) or Indian (91 + 10) number is clear enough.
  if (!trimmed.startsWith("+") && !trimmed.startsWith("00") && !/^(977|91)\d{10}$/.test(digits)) return null;
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

/** 9779812345678 → "+977 9812345678", the way Nepali numbers are usually written. */
export function displayNumber(digits: string): string {
  if (digits.startsWith("977")) return `+977 ${digits.slice(3)}`;
  if (digits.startsWith("91")) return `+91 ${digits.slice(2)}`;
  return `+${digits}`;
}

/** The number the WhatsApp buttons use: the first one, if WhatsApp is on for it. */
export function mainWhatsApp(numbers: ContactNumber[]): string | null {
  const first = numbers[0];
  return first?.whatsapp ? first.number : null;
}

/** The number "Call" buttons and the invoice use: the first one that takes calls. */
export function mainCall(numbers: ContactNumber[]): string | null {
  return numbers.find((n) => n.call)?.number ?? null;
}

/** Every number that takes calls, main one first: the header's top bar shows them on a computer. */
export function callNumbers(numbers: ContactNumber[]): string[] {
  return numbers.filter((n) => n.call).map((n) => n.number);
}

const label = z.string().trim().max(40, "Keep the label under 40 characters.");

const row = z
  .object({
    number: z.string(),
    labelEn: label,
    labelNe: label,
    whatsapp: z.boolean(),
    call: z.boolean(),
  })
  .transform((r, ctx) => {
    const number = normalizeNumber(r.number);
    if (!number) {
      ctx.addIssue({ code: "custom", path: ["number"], message: "Write it with the country code, e.g. +977 98XXXXXXXX." });
      return z.NEVER;
    }
    if (!r.whatsapp && !r.call) {
      ctx.addIssue({ code: "custom", path: ["whatsapp"], message: "Tick WhatsApp, calls or both." });
      return z.NEVER;
    }
    const out: ContactNumber = { number, whatsapp: r.whatsapp, call: r.call };
    if (r.labelEn) out.labelEn = r.labelEn;
    if (r.labelNe) out.labelNe = r.labelNe;
    return out;
  });

/**
 * The list as the admin form sends it, with the main number's position.
 * Returns the numbers with the main one moved to the top.
 */
export const contactNumbersSchema = z
  .object({
    numbers: z.array(row).max(CONTACT_MAX_NUMBERS, `Up to ${CONTACT_MAX_NUMBERS} numbers.`),
    main: z.number().int().min(0),
  })
  .superRefine(({ numbers, main }, ctx) => {
    const seen = new Map<string, number>();
    numbers.forEach((n, i) => {
      if (seen.has(n.number)) ctx.addIssue({ code: "custom", path: ["numbers", i, "number"], message: "This number is already in the list." });
      seen.set(n.number, i);
    });
    const chosen = numbers[main];
    if (numbers.length && !chosen) ctx.addIssue({ code: "custom", path: ["main"], message: "Choose the main number." });
    if (chosen && !chosen.whatsapp) {
      ctx.addIssue({ code: "custom", path: ["numbers", main, "whatsapp"], message: "The main number must have WhatsApp: order messages go to it." });
    }
  })
  .transform(({ numbers, main }) => (numbers.length ? [numbers[main]!, ...numbers.filter((_, i) => i !== main)] : []));

/** Reads what is stored, skipping anything malformed rather than breaking every page. */
export function parseStoredNumbers(value: unknown): ContactNumber[] {
  const list = (value as { numbers?: unknown } | null | undefined)?.numbers;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (n): n is ContactNumber =>
      typeof n === "object" && n !== null && typeof n.number === "string" && /^\d{8,15}$/.test(n.number),
  );
}
