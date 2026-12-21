import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connectDb } from "@/lib/db";
import { AdminUserModel } from "@/models";
import { readSession } from "./session";

/**
 * Data access layer for admin auth. Every admin page and Server Action goes through
 * requireAdmin(); the proxy's cookie check is only an early redirect, not protection.
 */

export type CurrentAdmin = {
  id: string;
  name: string;
  email: string;
};

/** The signed-in, active admin, or null. Deduplicated per request. */
export const getCurrentAdmin = cache(async (): Promise<CurrentAdmin | null> => {
  const adminId = await readSession();
  if (!adminId) return null;
  await connectDb();
  const user = await AdminUserModel.findOne({ _id: adminId, isActive: true })
    .select("name email")
    .lean();
  if (!user) return null;
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
  };
});

export async function requireAdmin(): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}
