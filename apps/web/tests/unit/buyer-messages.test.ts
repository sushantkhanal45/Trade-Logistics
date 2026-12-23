import { describe, expect, it } from "vitest";
import { buyerMessage, buyerMessageHref, messageKindFor, type MessageOrder } from "@/lib/admin/buyer-messages";
import type { OrderStatus } from "@/lib/admin/order-workflow";

const base: MessageOrder = {
  orderNo: "PITL-2026-12-00007",
  locale: "en",
  customerName: "Ram Thapa",
  status: "PENDING_PAYMENT",
  fulfilment: "DELIVERY",
  totalPaisa: 640_000,
  rejectionReason: null,
  invoiceNo: null,
  closingReason: null,
};

describe("messageKindFor", () => {
  it("picks the update that fits each status", () => {
    const cases: [OrderStatus, string | null][] = [
      ["AWAITING_CONFIRMATION", null],
      ["PENDING_PAYMENT", "paymentRequest"],
      ["PLACED", "paymentRequest"],
      ["PAYMENT_SUBMITTED", null],
      ["PAYMENT_VERIFIED", "paymentVerified"],
      ["PROCESSING", "paymentVerified"],
      ["DISPATCHED", "dispatched"],
      ["READY_FOR_PICKUP", "readyForPickup"],
      ["COMPLETED", null],
      ["CANCELLED", "cancelled"],
      ["REFUNDED", "refunded"],
    ];
    for (const [status, kind] of cases) expect(messageKindFor({ status, rejectionReason: null }), status).toBe(kind);
  });

  it("after a payment wasn't found, says so instead of asking again", () => {
    expect(messageKindFor({ status: "PENDING_PAYMENT", rejectionReason: "No payment with this ID" })).toBe("paymentNotFound");
  });
});

describe("buyerMessage", () => {
  it("asks for payment with the total and order number", () => {
    const t = buyerMessage("paymentRequest", base);
    expect(t).toContain("Namaste Ram Thapa");
    expect(t).toMatch(/NPR\s6,400/);
    expect(t).toContain("write PITL-2026-12-00007 in the payment remarks");
  });

  it("passes on the reason a payment wasn't found, without doubling the full stop", () => {
    const t = buyerMessage("paymentNotFound", { ...base, rejectionReason: "No payment with this ID yet." });
    expect(t).toContain("Reason: No payment with this ID yet. Please check");
  });

  it("confirms payment, names the invoice, and says what happens next", () => {
    const delivery = buyerMessage("paymentVerified", { ...base, invoiceNo: "INV-2026-00003" });
    expect(delivery).toMatch(/received your payment of NPR\s6,400 for order/);
    expect(delivery).toContain("Your invoice INV-2026-00003 is on your order page.");
    expect(delivery).toContain("when it's dispatched");
    const pickup = buyerMessage("paymentVerified", { ...base, fulfilment: "PICKUP" });
    expect(pickup).toContain("ready to collect");
    expect(pickup).not.toContain("invoice");
  });

  it("gives the cancel or refund reason only when there is one", () => {
    expect(buyerMessage("cancelled", { ...base, closingReason: "Out of stock" })).toContain("cancelled. Reason: Out of stock.");
    expect(buyerMessage("cancelled", base)).not.toContain("Reason");
    expect(buyerMessage("refunded", { ...base, closingReason: "  " })).not.toContain("Reason");
  });

  it("writes in Nepali for a Nepali order, with Nepali digits", () => {
    const ne = { ...base, locale: "ne" as const };
    expect(buyerMessage("dispatched", ne)).toContain("पठाइएको छ");
    expect(buyerMessage("paymentVerified", ne)).toContain("६,४००");
    expect(buyerMessage("cancelled", { ...ne, closingReason: "सामान सकियो" })).toContain("कारण: सामान सकियो। ");
    expect(buyerMessage("cancelled", { ...ne, closingReason: "सामान सकियो।" })).toContain("कारण: सामान सकियो। ");
  });

  it("builds a wa.me link with the text encoded", () => {
    expect(buyerMessageHref("9779800000001", "Hi & bye")).toBe("https://wa.me/9779800000001?text=Hi%20%26%20bye");
  });
});
