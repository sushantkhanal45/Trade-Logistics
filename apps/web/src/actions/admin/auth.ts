"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import { getDummyHash, verifyPassword } from "@/lib/auth/password";
import { createSession, deleteSession } from "@/lib/auth/session";
import { AdminUserModel, AuditLogModel, LoginAttemptModel } from "@/models";

const MAX_FAILURES = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

export type LoginState = { error?: "missing" | "invalid" | "locked" | "server"; email?: string };

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(120),
  password: z.string().min(1).max(200),
  next: z.string().optional(),
});

/** Only same-site admin paths, so ?next= can't send someone to another site. */
function safeNext(next: string | undefined): string {
  return next && next.startsWith("/admin") && !next.startsWith("//") && !next.includes("\\")
    ? next
    : "/admin";
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    // Empty fields (e.g. submitted before the page hydrated) are not a failed attempt: nothing to count.
    const email = String(formData.get("email") ?? "");
    const missing = !email.trim() || !formData.get("password");
    return { error: missing ? "missing" : "invalid", email };
  }
  const { email, password, next } = parsed.data;

  try {
    await connectDb();

    const since = new Date(Date.now() - LOCKOUT_MS);
    if ((await LoginAttemptModel.countDocuments({ email, at: { $gte: since } })) >= MAX_FAILURES) {
      return { error: "locked", email };
    }

    const user = await AdminUserModel.findOne({ email, isActive: true }).select("passwordHash").lean();
    // Hash something either way so a wrong email takes as long as a wrong password.
    const ok = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));

    if (!user || !ok) {
      await LoginAttemptModel.create({ email });
      return { error: "invalid", email };
    }

    await LoginAttemptModel.deleteMany({ email });
    await createSession(user._id);
    await AuditLogModel.create({ actorId: user._id, action: "login", entity: "AdminUser", entityId: String(user._id) });
  } catch (err) {
    console.error("admin login failed", err);
    return { error: "server", email };
  }

  redirect(safeNext(next));
}

export async function logout(): Promise<void> {
  await deleteSession();
  redirect("/admin/login");
}
