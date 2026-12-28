import "server-only";
import { connectDb } from "@/lib/db";
import { getDummyHash, verifyPassword } from "@/lib/auth/password";
import { AdminUserModel, LoginAttemptModel } from "@/models";
import type { CurrentAdmin } from "@/lib/auth/dal";

/**
 * Wrong passwords are counted per email, whether typed at sign-in or when an admin
 * confirms a sensitive change. Five within 15 minutes and both stop working until the
 * oldest falls out of the window, so a stolen session can't be used to guess the password.
 */
export const MAX_FAILURES = 5;
export const LOCKOUT_MS = 15 * 60 * 1000;

export async function isLockedOut(email: string): Promise<boolean> {
  const since = new Date(Date.now() - LOCKOUT_MS);
  return (await LoginAttemptModel.countDocuments({ email, at: { $gte: since } })) >= MAX_FAILURES;
}

export async function recordFailure(email: string): Promise<void> {
  await LoginAttemptModel.create({ email });
}

export async function clearFailures(email: string): Promise<void> {
  await LoginAttemptModel.deleteMany({ email });
}

export type PasswordCheck = "ok" | "wrong" | "locked";

/** Asks the signed-in admin for their password again before a change to where buyers pay. */
export async function confirmPassword(admin: CurrentAdmin, password: string): Promise<PasswordCheck> {
  await connectDb();
  if (await isLockedOut(admin.email)) return "locked";

  const user = await AdminUserModel.findOne({ _id: admin.id, isActive: true }).select("passwordHash").lean();
  // Hash something either way, as at sign-in.
  const ok = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !ok) {
    await recordFailure(admin.email);
    return "wrong";
  }
  await clearFailures(admin.email);
  return "ok";
}
