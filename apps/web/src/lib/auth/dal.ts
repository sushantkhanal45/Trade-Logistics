import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connectDb } from "@/lib/db";
import { AdminUserModel, type ADMIN_ROLES } from "@/models";
import { readSession } from "./session";

/**
 * Data access layer for admin auth. Every admin page and Server Action goes through
 * requireAdmin(); the proxy's cookie check is only an early redirect, not protection.
 */

export type CurrentAdmin = {
  id: string;
  name: string;
  email: string;
  role: (typeof ADMIN_ROLES)[number];
  canEditPrices: boolean;
  canVerifyPayments: boolean;
};

export type Permission = "editPrices" | "verifyPayments" | "manageStaff";

/** Owners can do everything; staff get what the owner has ticked for them. */
export function can(admin: CurrentAdmin, permission: Permission): boolean {
  if (admin.role === "OWNER") return true;
  switch (permission) {
    case "editPrices":
      return admin.canEditPrices;
    case "verifyPayments":
      return admin.canVerifyPayments;
    case "manageStaff":
      return false;
  }
}

/** The signed-in, active admin, or null. Deduplicated per request. */
export const getCurrentAdmin = cache(async (): Promise<CurrentAdmin | null> => {
  const adminId = await readSession();
  if (!adminId) return null;
  await connectDb();
  const user = await AdminUserModel.findOne({ _id: adminId, isActive: true })
    .select("name email role canEditPrices canVerifyPayments")
    .lean();
  if (!user) return null;
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    canEditPrices: user.canEditPrices,
    canVerifyPayments: user.canVerifyPayments,
  };
});

export async function requireAdmin(): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}
