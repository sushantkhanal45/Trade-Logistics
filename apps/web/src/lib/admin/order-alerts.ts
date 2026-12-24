import "server-only";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { countryName, HOME_COUNTRY } from "@/lib/countries";
import { OrderModel } from "@/models";
import { newOrderAlert, paymentAlert, type AdminAlertsResponse, type AlertOrder } from "./alert-text";
import { countOrdersNeedingAction } from "./orders";

/**
 * Each call also looks this far before `since`, so an order still being saved during the
 * last call is not missed; the browser drops alerts it has already shown, by key.
 */
const OVERLAP_MS = 30_000;
/** Per kind. A backlog this size is shown as one summary anyway. */
const MAX_PER_KIND = 20;

const FIELDS = "orderNo customerName totalPaisa status country createdAt paymentReportedAt transactionId";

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

  const order = (o: (typeof placed)[number]): AlertOrder => ({
    id: o._id.toString(),
    orderNo: o.orderNo,
    customerName: o.customerName,
    totalPaisa: o.totalPaisa,
    status: o.status,
    abroad: o.country === HOME_COUNTRY ? null : countryName(o.country, "en"),
    createdAt: o.createdAt,
    transactionId: o.transactionId,
  });
  const alerts = [
    ...placed.map((o) => newOrderAlert(order(o))),
    ...paid.flatMap((o) => (o.paymentReportedAt ? [paymentAlert(order(o), o.paymentReportedAt)] : [])),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return { now: now.toISOString(), needsAction, alerts };
}
