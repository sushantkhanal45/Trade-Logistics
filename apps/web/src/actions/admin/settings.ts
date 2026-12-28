"use server";

import mongoose from "mongoose";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { confirmPassword } from "@/lib/auth/attempts";
import { getPaymentQrSetting, PAYMENT_QR_KEY, type PaymentQrSetting } from "@/lib/order";
import { CONTACT_NUMBERS_KEY, CONTACT_TAG, SOCIAL_LINKS_KEY } from "@/lib/contact";
import { parseSocialLinks, SOCIAL_PLATFORMS, type SocialKey, type SocialLinks } from "@/lib/social";
import { contactNumbersSchema } from "@/lib/contact-numbers";
import { QR_MAX_BYTES } from "@/lib/validation/payment-qr";
import { AuditLogModel, SettingModel } from "@/models";

export type PaymentQrState =
  | { status: "idle" }
  | { status: "saved"; at: number }
  | { status: "invalid"; field: string; message: string }
  | { status: "error"; message: string };

const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`);
const fields = z.object({ bankName: text(80), accountName: text(120), accountNumber: text(40) });

/** Identify the image by its first bytes, not by the name or type the browser sent. */
function sniffImage(bytes: Uint8Array): string | null {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

/**
 * FR-14: the QR buyers pay to and the account details shown under it.
 * Every save asks for the admin's password again: these decide where buyers send money,
 * so a session left open on a shared computer is not enough to change them.
 */
export async function savePaymentQr(_prev: PaymentQrState, formData: FormData): Promise<PaymentQrState> {
  const admin = await requireAdmin();

  const parsed = fields.safeParse({
    bankName: formData.get("bankName") ?? "",
    accountName: formData.get("accountName") ?? "",
    accountNumber: formData.get("accountNumber") ?? "",
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { status: "invalid", field: String(issue?.path[0] ?? ""), message: issue?.message ?? "Check the form." };
  }

  const file = formData.get("qr");
  let image: PaymentQrSetting["image"];
  if (file instanceof File && file.size > 0) {
    if (file.size > QR_MAX_BYTES) return { status: "invalid", field: "qr", message: "The image is over 700 KB. Crop it to the QR code or save it smaller." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = sniffImage(bytes);
    if (!mime) return { status: "invalid", field: "qr", message: "Upload a PNG, JPG or WebP image." };
    image = { mime, base64: Buffer.from(bytes).toString("base64") };
  }

  const password = formData.get("password");
  if (typeof password !== "string" || !password) {
    return { status: "invalid", field: "password", message: "Enter your password to save." };
  }
  // The sign-in form refuses anything longer, so no working password is.
  if (password.length > 200) return { status: "invalid", field: "password", message: "That password isn't right." };
  try {
    const check = await confirmPassword(admin, password);
    if (check === "locked") {
      return { status: "invalid", field: "password", message: "Too many wrong passwords. Wait 15 minutes, then try again." };
    }
    if (check === "wrong") return { status: "invalid", field: "password", message: "That password isn't right." };
  } catch (err) {
    console.error("savePaymentQr password check failed", err);
    return { status: "error", message: "Could not check your password. Please try again." };
  }

  try {
    await connectDb();
    const current = await getPaymentQrSetting();
    const remove = formData.get("removeQr") === "on";
    const next: PaymentQrSetting = {
      ...(image ? { image } : !remove && current.image ? { image: current.image } : {}),
      ...(parsed.data.bankName && { bankName: parsed.data.bankName }),
      ...(parsed.data.accountName && { accountName: parsed.data.accountName }),
      ...(parsed.data.accountNumber && { accountNumber: parsed.data.accountNumber }),
    };

    await mongoose.connection.transaction(async (session) => {
      await SettingModel.updateOne({ _id: PAYMENT_QR_KEY }, { $set: { value: next } }, { upsert: true, session });
      await AuditLogModel.create(
        [
          {
            actorId: admin.id,
            action: "settings.payment-qr",
            entity: "Setting",
            entityId: PAYMENT_QR_KEY,
            // The image itself is not copied into the log; only whether it changed.
            data: {
              image: image ? "replaced" : remove && current.image ? "removed" : "unchanged",
              bankName: next.bankName ?? null,
              accountName: next.accountName ?? null,
              accountNumber: next.accountNumber ?? null,
            },
          },
        ],
        { session },
      );
    });
  } catch (err) {
    console.error("savePaymentQr failed", err);
    return { status: "error", message: "Could not save. Please try again." };
  }

  revalidatePath("/admin/settings");
  return { status: "saved", at: Date.now() };
}

export type ContactNumbersState =
  | { status: "idle" }
  | { status: "saved"; at: number }
  /** `path` is where the problem is, e.g. "numbers.1.number", so the form can show it by that field. */
  | { status: "invalid"; path: string; message: string }
  | { status: "error"; message: string };

/**
 * The business's phone and WhatsApp numbers. The main one (first after saving)
 * gets every pre-filled WhatsApp message; all of them are listed on the contact page.
 */
export async function saveContactNumbers(_prev: ContactNumbersState, formData: FormData): Promise<ContactNumbersState> {
  const admin = await requireAdmin();

  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("payload") ?? ""));
  } catch {
    return { status: "error", message: "Could not read the form. Reload the page and try again." };
  }
  const parsed = contactNumbersSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { status: "invalid", path: issue?.path.join(".") ?? "", message: issue?.message ?? "Check the numbers." };
  }
  const numbers = parsed.data;

  try {
    await connectDb();
    await mongoose.connection.transaction(async (session) => {
      await SettingModel.updateOne({ _id: CONTACT_NUMBERS_KEY }, { $set: { value: { numbers } } }, { upsert: true, session });
      await AuditLogModel.create(
        [{ actorId: admin.id, action: "settings.contact-numbers", entity: "Setting", entityId: CONTACT_NUMBERS_KEY, data: { numbers } }],
        { session },
      );
    });
  } catch (err) {
    console.error("saveContactNumbers failed", err);
    return { status: "error", message: "Could not save. Please try again." };
  }

  // The floating WhatsApp button is on every page: clear the cached numbers everywhere.
  updateTag(CONTACT_TAG);
  revalidatePath("/admin/settings");
  return { status: "saved", at: Date.now() };
}

export type SocialLinksState =
  | { status: "idle" }
  /** `links` are the cleaned-up links as stored, so the form can show them. */
  | { status: "saved"; at: number; links: SocialLinks }
  | { status: "invalid"; field: SocialKey; message: string }
  | { status: "error"; message: string };

/** Facebook, Instagram and other pages, shown in the footer and on the contact page. */
export async function saveSocialLinks(_prev: SocialLinksState, formData: FormData): Promise<SocialLinksState> {
  const admin = await requireAdmin();

  const raw = Object.fromEntries(SOCIAL_PLATFORMS.map(({ key }) => [key, String(formData.get(key) ?? "")]));
  const parsed = parseSocialLinks(raw);
  if (!parsed.ok) return { status: "invalid", field: parsed.field, message: parsed.message };
  const links = parsed.links;

  try {
    await connectDb();
    await mongoose.connection.transaction(async (session) => {
      await SettingModel.updateOne({ _id: SOCIAL_LINKS_KEY }, { $set: { value: links } }, { upsert: true, session });
      await AuditLogModel.create(
        [{ actorId: admin.id, action: "settings.social-links", entity: "Setting", entityId: SOCIAL_LINKS_KEY, data: { links } }],
        { session },
      );
    });
  } catch (err) {
    console.error("saveSocialLinks failed", err);
    return { status: "error", message: "Could not save. Please try again." };
  }

  // The footer is on every page.
  updateTag(CONTACT_TAG);
  revalidatePath("/admin/settings");
  return { status: "saved", at: Date.now(), links };
}
