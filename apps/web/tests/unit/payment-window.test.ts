import { describe, expect, it } from "vitest";
import { site } from "@/config/site";
import { isPaymentOverdue, paymentDeadline } from "@/lib/payment-window";

describe("payment window", () => {
  const now = Date.parse("2026-12-23T09:00:00Z");

  it("gives the buyer the configured number of hours", () => {
    expect(paymentDeadline(now).getTime() - now).toBe(site.paymentWindowHours * 3_600_000);
  });

  it("is overdue from the deadline itself, only while waiting for payment", () => {
    const deadline = new Date(now);
    expect(isPaymentOverdue("PENDING_PAYMENT", deadline, now - 1)).toBe(false);
    expect(isPaymentOverdue("PENDING_PAYMENT", deadline, now)).toBe(true);
    for (const status of ["PAYMENT_SUBMITTED", "PAYMENT_VERIFIED", "AWAITING_CONFIRMATION", "CANCELLED"]) {
      expect(isPaymentOverdue(status, deadline, now + 1)).toBe(false);
    }
  });

  it("never expires an order without a deadline", () => {
    expect(isPaymentOverdue("PENDING_PAYMENT", undefined, now)).toBe(false);
    expect(isPaymentOverdue("PENDING_PAYMENT", null, now)).toBe(false);
  });
});
