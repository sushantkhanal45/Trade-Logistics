import { formatNpr } from "@/lib/format";
import { ORDER_STATUS_LABELS, type OrderStatus } from "./order-workflow";

// Wording for the admin's order alerts. Used by the server (lib/admin/order-alerts.ts,
// lib/push.ts) and the browser (components/admin/AdminAlerts.tsx), so it holds no database code.

/** Something the owner should hear about (FR-10): shown in the open admin, and sent by push. */
export type AdminAlert = {
  /** Also the notification tag, so several open admin tabs show it once. */
  key: string;
  kind: "order" | "payment";
  title: string;
  body: string;
  href: string;
  /** ISO time it happened. */
  at: string;
};

/** What GET /admin/api/alerts answers. */
export type AdminAlertsResponse = {
  /** Server time of this answer; sent back as `since` on the next call. */
  now: string;
  /** Orders in the "Needs action" tab, for the menu badge and the tab title. */
  needsAction: number;
  /** Newest first. On the first call these are only a baseline, recorded as seen. */
  alerts: AdminAlert[];
};

/** What the browser shows for one or more alerts. */
export type AlertNotice = Pick<AdminAlert, "key" | "title" | "body" | "href">;

/** More new alerts than this at once (say, after a laptop wakes) become one summary. */
export const ALERTS_BEFORE_SUMMARY = 3;

export type AlertOrder = {
  id: string;
  orderNo: string;
  customerName: string;
  totalPaisa: number;
  status: OrderStatus;
  /** Delivery country's name, for orders from outside Nepal. */
  abroad: string | null;
  createdAt: Date;
  transactionId?: string | null;
};

/** The admin is in English. */
const npr = (paisa: number) => formatNpr(paisa / 100, "en");

/** An alert's key; push alerts are queued by it (lib/outbox.ts) and rebuilt from it (lib/push.ts). */
export const orderAlertKey = (orderId: string) => `order:${orderId}`;
/** Reported again after "payment not found": a new alert, not a repeat. */
export const paymentAlertKey = (orderId: string, reportedAt: Date) => `payment:${orderId}:${reportedAt.getTime()}`;

/** A website order was placed. The status says what it waits for (payment, or a total to confirm). */
export function newOrderAlert(o: AlertOrder): AdminAlert {
  return {
    key: orderAlertKey(o.id),
    kind: "order",
    title: `New order ${o.orderNo}`,
    body: [o.customerName, o.abroad, npr(o.totalPaisa), ORDER_STATUS_LABELS[o.status]].filter(Boolean).join(" · "),
    href: `/admin/orders/${o.id}`,
    at: o.createdAt.toISOString(),
  };
}

/** The buyer reported a payment (transaction ID) for staff to check against the account. */
export function paymentAlert(o: AlertOrder, reportedAt: Date): AdminAlert {
  return {
    key: paymentAlertKey(o.id, reportedAt),
    kind: "payment",
    title: `Payment to verify: ${o.orderNo}`,
    body: [o.customerName, npr(o.totalPaisa), o.transactionId && `Transaction ID ${o.transactionId}`].filter(Boolean).join(" · "),
    href: `/admin/orders/${o.id}`,
    at: reportedAt.toISOString(),
  };
}

/**
 * Notifications for alerts not shown before: one each, or past ALERTS_BEFORE_SUMMARY a
 * single summary that opens the Orders list (all orders when new ones are among them,
 * since unpaid orders are not in "Needs action").
 */
export function noticesFor(fresh: AdminAlert[]): AlertNotice[] {
  if (fresh.length <= ALERTS_BEFORE_SUMMARY) return fresh;
  const orders = fresh.filter((a) => a.kind === "order").length;
  const payments = fresh.length - orders;
  const parts = [
    orders > 0 && `${orders} new order${orders === 1 ? "" : "s"}`,
    payments > 0 && `${payments} payment${payments === 1 ? "" : "s"} to verify`,
  ].filter(Boolean);
  return [
    {
      key: `summary:${fresh[0].key}`,
      title: parts.join(" and "),
      body: "Open Orders to see them.",
      href: orders > 0 ? "/admin/orders?view=ALL" : "/admin/orders",
    },
  ];
}
