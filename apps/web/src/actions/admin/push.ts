"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { deviceLabel, pushKeys, pushSubscriptionInput, sendPush } from "@/lib/push";
import { AuditLogModel, PushDeviceModel } from "@/models";

// Order alerts by push (lib/push.ts): the browser side is components/admin/AdminAlerts.tsx
// (the Orders page switch) and components/admin/PushDevices.tsx (Settings → Order alerts).

/** The key a browser subscribes with, or null while push isn't set up on the server. */
export async function getPushKey(): Promise<string | null> {
  await requireAdmin();
  return pushKeys()?.publicKey ?? null;
}

/**
 * Stores this browser's subscription, or refreshes it: called when alerts are switched on,
 * and again on each visit while they are on, as browsers sometimes replace a subscription.
 */
export async function savePushSubscription(input: unknown): Promise<{ ok: boolean }> {
  const admin = await requireAdmin();
  const keys = pushKeys();
  const parsed = pushSubscriptionInput.safeParse(input);
  if (!keys || !parsed.success) return { ok: false };
  const device = deviceLabel((await headers()).get("user-agent") ?? "");

  await connectDb();
  const save = () =>
    PushDeviceModel.updateOne(
      { endpoint: parsed.data.endpoint },
      { $set: { keys: parsed.data.keys, serverKey: keys.publicKey, adminId: admin.id, device } },
      { upsert: true },
    );
  let res: Awaited<ReturnType<typeof save>>;
  try {
    res = await save();
  } catch (err) {
    // Two tabs saved the same new device at once; the second now finds it and updates it.
    if ((err as { code?: number }).code !== 11000) throw err;
    res = await save();
  }
  if (res.upsertedId) {
    // A new device will see order details: recorded, as other settings changes are.
    await AuditLogModel.create({
      actorId: admin.id,
      action: "push.device-added",
      entity: "PushDevice",
      entityId: res.upsertedId.toString(),
      data: { device },
    });
    revalidatePath("/admin/settings");
  }
  return { ok: true };
}

/** Alerts switched off in this browser. */
export async function removePushSubscription(endpoint: unknown): Promise<void> {
  const admin = await requireAdmin();
  if (typeof endpoint !== "string" || endpoint.length > 1000) return;
  await connectDb();
  const gone = await PushDeviceModel.findOneAndDelete({ endpoint }).select("device").lean();
  if (gone) await logRemoved(admin.id, gone._id, gone.device);
}

/** Settings → Order alerts: "Remove" next to a device, e.g. a lost phone. */
export async function removePushDevice(id: string): Promise<{ ok: boolean }> {
  const admin = await requireAdmin();
  if (!Types.ObjectId.isValid(id)) return { ok: false };
  await connectDb();
  const gone = await PushDeviceModel.findByIdAndDelete(id).select("device").lean();
  if (gone) await logRemoved(admin.id, gone._id, gone.device);
  return { ok: true };
}

async function logRemoved(actorId: string, id: Types.ObjectId, device: string) {
  await AuditLogModel.create({ actorId, action: "push.device-removed", entity: "PushDevice", entityId: id.toString(), data: { device } });
  revalidatePath("/admin/settings");
}

export type TestPushResult =
  | { status: "off" }
  | { status: "none" }
  | { status: "sent"; sent: number; removed: number; failed: number };

/** Settings → Order alerts: a test alert to every device. */
export async function sendTestPush(): Promise<TestPushResult> {
  await requireAdmin();
  if (!pushKeys()) return { status: "off" };
  const r = await sendPush({
    title: "Test alert",
    body: "New orders and payments to verify will show like this.",
    // Unique, so a second test shows again instead of replacing the first quietly.
    tag: `test:${Date.now()}`,
    href: "/admin/orders",
  });
  revalidatePath("/admin/settings");
  if (r.sent + r.removed + r.failed.length === 0) return { status: "none" };
  return { status: "sent", sent: r.sent, removed: r.removed, failed: r.failed.length };
}
