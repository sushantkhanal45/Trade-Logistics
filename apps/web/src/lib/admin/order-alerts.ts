import "server-only";
import { Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { countryName, HOME_COUNTRY } from "@/lib/countries";
import { OrderModel, type Order } from "@/models";
import { newOrderAlert, paymentAlert, type AdminAlert, type AdminAlertsResponse, type AlertOrder } from "./alert-text";
import { countOrdersNeedingAction } from "./orders";

/**
 * Each call also looks this far before `since`, so an order still being saved during the
 * last call is not missed; the browser drops alerts it has already shown, by key.
 */
const OVERLAP_MS = 30_000;
/** Per kind. A backlog this size is shown as one summary anyway. */
const MAX_PER_KIND = 20;

const FIELDS = "orderNo customerName totalPaisa status country createdAt paymentReportedAt transactionId";

type AlertOrderDoc = Pick<Order, "orderNo" | "customerName" | "totalPaisa" | "status" | "country" | "createdAt" | "transactionId"> & {
  _id: Types.ObjectId;
};

const toAlertOrder = (o: AlertOrderDoc): AlertOrder => ({
  id: o._id.toString(),
  orderNo: o.orderNo,
  customerName: o.customerName,
  totalPaisa: o.totalPaisa,
  status: o.status,
  abroad: o.country === HOME_COUNTRY ? null : countryName(o.country, "en"),
  createdAt: o.createdAt,
  transactionId: o.transactionId,
});

/**
 * For the open admin (GET /admin/api/alerts): the "Needs action" count, and website orders
 * placed and payments reported after `since` (minus the overlap). The first call has no
 * `since`: its alerts cover only the overlap, and the browser records them as already seen
 * rather than announcing what staff can see on the page they just opened.
 */
export async function getAdminAlerts(since: Date | null): Promise<AdminAlertsResponse> {
  await requireAdmin();
  await connectDb();
  const now = new Date();
  const from = new Date(Math.min(since?.getTime() ?? now.getTime(), now.getTime()) - OVERLAP_MS);
  const [needsAction, placed, paid] = await Promise.all([
    countOrdersNeedingAction(),
    // Staff type in WhatsApp orders themselves, so only website orders are news.
    OrderModel.find({ source: "WEBSITE", createdAt: { $gt: from, $lte: now } })
      .sort({ createdAt: -1 })
      .limit(MAX_PER_KIND)
      .select(FIELDS)
      .lean(),
    OrderModel.find({ paymentReportedAt: { $gt: from, $lte: now } })
      .sort({ paymentReportedAt: -1 })
      .limit(MAX_PER_KIND)
      .select(FIELDS)
      .lean(),
  ]);

  const alerts = [
    ...placed.map((o) => newOrderAlert(toAlertOrder(o))),
    ...paid.flatMap((o) => (o.paymentReportedAt ? [paymentAlert(toAlertOrder(o), o.paymentReportedAt)] : [])),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return { now: now.toISOString(), needsAction, alerts };
}

/**
 * The alert a key names ("order:<id>" or "payment:<id>:<time>", as made by alert-text.ts),
 * worded from the order as it is now. Null if the order is gone or the key isn't one of these.
 * For push alerts (lib/push.ts), which are sent after the request that caused them.
 */
export async function loadAlert(key: string): Promise<AdminAlert | null> {
  const [kind, id, time] = key.split(":");
  if (!id || !Types.ObjectId.isValid(id)) return null;
  await connectDb();
  const o = await OrderModel.findById(id).select(FIELDS).lean();
  if (!o) return null;
  if (kind === "order") return newOrderAlert(toAlertOrder(o));
  const reportedAt = Number(time);
  if (kind === "payment" && Number.isInteger(reportedAt)) return paymentAlert(toAlertOrder(o), new Date(reportedAt));
  return null;
}
