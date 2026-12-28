"use client";

import { create } from "zustand";

/**
 * From the admin's alert check (components/admin/AdminAlerts.tsx):
 * - `needsAction`: orders in "Needs action", the badge on the Orders menu item. Null until the first answer.
 * - `push`: this browser gets alerts by push, so the open admin doesn't show them a second time.
 */
export const useAdminAlerts = create<{ needsAction: number | null; push: boolean }>(() => ({
  needsAction: null,
  push: false,
}));
