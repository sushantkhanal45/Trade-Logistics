import { site } from "@/config/site";

// The time a buyer has to pay by QR once they are asked to (PRD: default 24 hours).
// Past it the order stays open: the QR is no longer shown, and the buyer can still pay
// by contacting the firm, or the admin gives them more time.

const HOUR_MS = 3_600_000;

/** When a buyer asked to pay now must have paid by. */
export function paymentDeadline(now: number = Date.now()): Date {
  return new Date(now + site.paymentWindowHours * HOUR_MS);
}

/** Waiting for payment and past its deadline. */
export function isPaymentOverdue(status: string, expiresAt: Date | null | undefined, now: number = Date.now()): boolean {
  return status === "PENDING_PAYMENT" && !!expiresAt && expiresAt.getTime() <= now;
}
