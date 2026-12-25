import { INQUIRY_KEEP_DAYS } from "@/models/enums";

// When MongoDB will delete an enquiry (the index in models/leads.ts), as staff see it.

const DAY_MS = 24 * 3600 * 1000;
/** The list marks an enquiry once it has this many days left. */
export const EXPIRY_WARNING_DAYS = 30;

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" });

const deletedAt = (createdAt: string | Date) => new Date(createdAt).getTime() + INQUIRY_KEEP_DAYS * DAY_MS;

/** "4 Dec 2027" */
export const deletionDay = (createdAt: string | Date) => dayFormat.format(deletedAt(createdAt));

/** "Deletes in 12 days" near the end; null while there is plenty of time. */
export function deletionWarning(createdAt: string | Date, now = Date.now()): string | null {
  const days = Math.ceil((deletedAt(createdAt) - now) / DAY_MS);
  if (days > EXPIRY_WARNING_DAYS) return null;
  return days <= 1 ? "Deletes within a day" : `Deletes in ${days} days`;
}
