"use client";

import { create } from "zustand";

/**
 * Orders in "Needs action", from the admin's alert check (components/admin/AdminAlerts.tsx),
 * shown as the badge on the Orders menu item. Null until the first answer.
 */
export const useAdminAlerts = create<{ needsAction: number | null }>(() => ({ needsAction: null }));
