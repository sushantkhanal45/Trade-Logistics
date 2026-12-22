import type { ORDER_STATUSES } from "@/models/orders";

// The order workflow staff follow (FR-16, FR-19). Shared by the server action, which
// enforces it, and the admin pages, which only offer what it allows.

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type Fulfilment = "DELIVERY" | "PICKUP";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  AWAITING_CONFIRMATION: "Total to confirm",
  PENDING_PAYMENT: "Waiting for payment",
  PLACED: "Placed",
  PAYMENT_SUBMITTED: "Payment to verify",
  PAYMENT_VERIFIED: "Paid",
  PROCESSING: "Being prepared",
  DISPATCHED: "Dispatched",
  READY_FOR_PICKUP: "Ready for pickup",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};

/** List tabs, in the order staff work through them. */
export const ORDER_TABS = ["ACTION", "UNPAID", "FULFIL", "CLOSED", "ALL"] as const;
export type OrderTab = (typeof ORDER_TABS)[number];
export const DEFAULT_ORDER_TAB: OrderTab = "ACTION";

export const ORDER_TAB_LABELS: Record<OrderTab, string> = {
  ACTION: "Needs action",
  UNPAID: "Waiting for payment",
  FULFIL: "To fulfil",
  CLOSED: "Closed",
  ALL: "All",
};

export const isOrderTab = (v: unknown): v is OrderTab => (ORDER_TABS as readonly unknown[]).includes(v);

/** Statuses behind each tab ("ALL" has no filter). */
export const TAB_STATUSES: Record<Exclude<OrderTab, "ALL">, OrderStatus[]> = {
  // Something only staff can move forward: a foreign total to confirm, a payment to check.
  ACTION: ["AWAITING_CONFIRMATION", "PAYMENT_SUBMITTED"],
  UNPAID: ["PENDING_PAYMENT", "PLACED"],
  FULFIL: ["PAYMENT_VERIFIED", "PROCESSING", "DISPATCHED", "READY_FOR_PICKUP"],
  CLOSED: ["COMPLETED", "CANCELLED", "REFUNDED"],
};

/** Delivery/freight can be set until the buyer has paid. */
export const CHARGE_EDITABLE: OrderStatus[] = ["AWAITING_CONFIRMATION", "PENDING_PAYMENT", "PLACED"];
/**
 * Quantities and prices can be corrected until payment is confirmed (FR-16). That includes a
 * reported payment, e.g. when the buyer paid a discount agreed on WhatsApp.
 */
export const ITEMS_EDITABLE: OrderStatus[] = ["AWAITING_CONFIRMATION", "PENDING_PAYMENT", "PLACED", "PAYMENT_SUBMITTED"];
/** Payment can be confirmed once a total is fixed (also for payments reported by phone). */
export const VERIFIABLE: OrderStatus[] = ["PENDING_PAYMENT", "PLACED", "PAYMENT_SUBMITTED"];
/** Cancelling needs no refund before money has been confirmed. */
export const CANCELLABLE: OrderStatus[] = ["AWAITING_CONFIRMATION", "PENDING_PAYMENT", "PLACED", "PAYMENT_SUBMITTED"];
/** After payment, stopping an order means refunding it. */
export const REFUNDABLE: OrderStatus[] = ["PAYMENT_VERIFIED", "PROCESSING", "DISPATCHED", "READY_FOR_PICKUP"];

/** The next fulfilment step, or null if the order is not in fulfilment. */
export function nextStep(status: OrderStatus, fulfilment: Fulfilment): OrderStatus | null {
  switch (status) {
    case "PAYMENT_VERIFIED":
      return "PROCESSING";
    case "PROCESSING":
      return fulfilment === "PICKUP" ? "READY_FOR_PICKUP" : "DISPATCHED";
    case "DISPATCHED":
    case "READY_FOR_PICKUP":
      return "COMPLETED";
    default:
      return null;
  }
}

/** Button text for moving to each fulfilment step. */
export const STEP_ACTION_LABELS: Partial<Record<OrderStatus, string>> = {
  PROCESSING: "Start preparing",
  DISPATCHED: "Mark dispatched",
  READY_FOR_PICKUP: "Mark ready for pickup",
  COMPLETED: "Mark completed",
};
