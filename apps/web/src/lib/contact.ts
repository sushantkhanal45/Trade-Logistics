import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connectDb } from "./db";
import { parseStoredNumbers, type ContactNumber } from "./contact-numbers";
import { SettingModel } from "@/models";

/** Setting key for the business's numbers (edited in /admin/settings). */
export const CONTACT_NUMBERS_KEY = "contact.numbers";

/** Tag to revalidate when the numbers change, so every page shows the new ones at once. */
export const CONTACT_TAG = "contact";

/**
 * The numbers in display order, the main one first. Cached because the floating
 * WhatsApp button is on every page; saving in the admin clears the cache.
 */
export async function getContactNumbers(): Promise<ContactNumber[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CONTACT_TAG);
  await connectDb();
  const row = await SettingModel.findById(CONTACT_NUMBERS_KEY).lean();
  return parseStoredNumbers(row?.value);
}
