// Through mongoose, which owns the driver; "mongodb" is not a direct dependency.
import type { mongo } from "mongoose";
import { DEMO_PRODUCT_SLUGS } from "../../src/lib/demo-products";

/**
 * What launch day clears, so real numbering starts at 00001 (DEPLOY.md section 6).
 * Everything else stays: categories, products, settings, admin users, the devices that get
 * order alerts, and the audit log.
 * quoterequests is the collection of the removed quote form; it may still hold test rows.
 */
export const RESET_COLLECTIONS = [
  "orders",
  "invoices",
  "inquiries",
  "quoterequests",
  "outboxjobs",
  "outboxlocks",
  "counters",
] as const;

export type ResetPlan = {
  counts: Record<(typeof RESET_COLLECTIONS)[number], number>;
  /** The records a person would recognise, so a real order is noticed before it is deleted. */
  orders: { orderNo: string; name: string; createdAt: Date | null }[];
  inquiries: { refNo: string; name: string; createdAt: Date | null }[];
  demoProducts: number;
};

export async function planLaunchReset(db: mongo.Db): Promise<ResetPlan> {
  const counts = Object.fromEntries(
    await Promise.all(RESET_COLLECTIONS.map(async (c) => [c, await db.collection(c).countDocuments()] as const)),
  ) as ResetPlan["counts"];
  const orders = await db
    .collection("orders")
    .find({}, { projection: { orderNo: 1, customerName: 1, createdAt: 1 } })
    .sort({ createdAt: 1 })
    .toArray();
  const inquiries = await db
    .collection("inquiries")
    .find({}, { projection: { refNo: 1, name: 1, createdAt: 1 } })
    .sort({ createdAt: 1 })
    .toArray();
  return {
    counts,
    orders: orders.map((o) => ({ orderNo: String(o.orderNo ?? "?"), name: String(o.customerName ?? ""), createdAt: o.createdAt ?? null })),
    inquiries: inquiries.map((i) => ({ refNo: String(i.refNo ?? "?"), name: String(i.name ?? ""), createdAt: i.createdAt ?? null })),
    demoProducts: await db.collection("products").countDocuments({ slug: { $in: [...DEMO_PRODUCT_SLUGS] } }),
  };
}

/** Empties every collection in RESET_COLLECTIONS and returns how many documents each lost. */
export async function applyLaunchReset(db: mongo.Db): Promise<Record<string, number>> {
  const deleted: Record<string, number> = {};
  for (const c of RESET_COLLECTIONS) deleted[c] = (await db.collection(c).deleteMany({})).deletedCount;
  return deleted;
}
