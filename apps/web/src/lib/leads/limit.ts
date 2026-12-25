import "server-only";
import { createHash } from "node:crypto";
import { connectDb } from "@/lib/db";
import { ContactLimitModel } from "@/models";

// Stops a script from flooding the enquiries and the Google Sheet through the contact form.

const HOUR_MS = 60 * 60 * 1000;
/** Contact messages an hour from one mobile number. */
export const MAX_PER_MOBILE = 5;
/** And from one internet connection. Higher, because phones on one network often share an address. */
export const MAX_PER_CONNECTION = 20;

/** The sender's address as the host reports it; null when unknown (then only the mobile counts). */
export function connectionOf(headers: Headers): string | null {
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim();
  return ip || null;
}

/** Counts one more message for this key in the current hour; returns the new count. */
async function count(kind: "mobile" | "connection", value: string, now: number): Promise<number> {
  const hour = Math.floor(now / HOUR_MS);
  // Hashed, and gone soon after the hour ends: enough to count with, not a record of who wrote.
  const id = createHash("sha256").update(`${kind}:${value}:${hour}`).digest("hex");
  const doc = await ContactLimitModel.findOneAndUpdate(
    { _id: id },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((hour + 1) * HOUR_MS) } },
    { upsert: true, returnDocument: "after" },
  ).lean();
  return doc?.count ?? 1;
}

/** Whether this sender may send another contact message now. Counts the attempt. */
export async function allowContact(mobile: string, connection: string | null, now = Date.now()): Promise<boolean> {
  await connectDb();
  if (connection && (await count("connection", connection, now)) > MAX_PER_CONNECTION) return false;
  return (await count("mobile", mobile, now)) <= MAX_PER_MOBILE;
}
