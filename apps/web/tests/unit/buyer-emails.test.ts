import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildEmail } from "@/lib/email/messages";
import { seal } from "@/lib/secret-box";
import { InvoiceModel, OrderModel } from "@/models";

/*
 * FR-10: the emails a buyer gets after ordering: invoice issued, payment not found, and the
 * confirmed total for an order from abroad. In the buyer's language, with their private link
 * when the order kept an encrypted copy of it, and nothing sent when there is nothing to do.
 */

process.env.OUTBOX_SECRET = "test-secret-for-buyer-emails-0123456789";
const TOKEN = "buyer-token-abc";

let replSet: MongoMemoryReplSet;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  await mongoose.connect(replSet.getUri("pitl_buyer_emails"));
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet?.stop();
});

beforeEach(async () => {
  await OrderModel.deleteMany({});
  await InvoiceModel.deleteMany({});
});

let n = 0;
async function order(over: Record<string, unknown> = {}) {
  n += 1;
  const [o] = await OrderModel.create([
    {
      orderNo: `PITL-2026-12-${String(n).padStart(5, "0")}`,
      accessTokenHash: `hash-${n}`,
      accessTokenSealed: seal({ token: TOKEN }),
      status: "PENDING_PAYMENT",
      locale: "en",
      customerName: "Asha Buyer",
      mobile: "9800000001",
      email: "asha@example.com",
      country: "NP",
      fulfilment: "DELIVERY",
      address: "Ward 5",
      city: "Kapilvastu",
      paymentMethod: "QR",
      items: [{ productId: null, name: "Masoor Dal", unit: "kg", quantity: 5, unitPricePaisa: 16_500, lineTotalPaisa: 82_500 }],
      subtotalPaisa: 82_500,
      deliveryChargePaisa: 0,
      totalPaisa: 82_500,
      ...over,
    },
  ]);
  return o._id.toString();
}

describe("buyer.invoice", () => {
  it("names the invoice and amount, and links to the invoice page", async () => {
    const id = await order({ status: "PAYMENT_VERIFIED" });
    await InvoiceModel.create({ invoiceNo: "INV-2026-12-00007", orderId: id, totalPaisa: 82_500 });

    const mail = await buildEmail("buyer.invoice", id, null);
    expect(mail?.to).toBe("asha@example.com");
    expect(mail?.subject).toMatch(/^Payment received for order PITL-2026-12-\d{5}$/);
    expect(mail?.text).toContain("INV-2026-12-00007");
    expect(mail?.text).toMatch(/NPR\s825/);
    expect(mail?.text).toContain("Masoor Dal: 5 kg");
    expect(mail?.text).toContain("We will contact you to arrange delivery.");
    expect(mail?.text).toMatch(new RegExp(`/en/order/PITL-[\\d-]+/invoice\\?t=${TOKEN}`));
  });

  it("is not sent once the invoice was cancelled", async () => {
    const id = await order({ status: "REFUNDED" });
    await InvoiceModel.create({ invoiceNo: "INV-2026-12-00008", orderId: id, totalPaisa: 82_500, status: "CANCELLED" });
    expect(await buildEmail("buyer.invoice", id, null)).toBeNull();
  });
});

describe("buyer.paymentRejected", () => {
  it("gives the reason, in Nepali for a Nepali order, with a link to the order page", async () => {
    const id = await order({ locale: "ne", rejectionReason: "Amount was NPR 800, not 825" });
    const mail = await buildEmail("buyer.paymentRejected", id, null);
    expect(mail?.subject).toContain("तपाईंको भुक्तानी भेटिएन");
    expect(mail?.text).toContain("Amount was NPR 800, not 825");
    expect(mail?.html).toContain('lang="ne"');
    expect(mail?.text).toMatch(new RegExp(`/ne/order/PITL-[\\d-]+\\?t=${TOKEN}`));
  });

  it("is not sent if the order was paid or cancelled before it went out", async () => {
    const id = await order({ status: "PAYMENT_VERIFIED", rejectionReason: "old" });
    expect(await buildEmail("buyer.paymentRejected", id, null)).toBeNull();
  });
});

describe("buyer.totalConfirmed", () => {
  it("gives the final total with freight and a pay link", async () => {
    const id = await order({ country: "IN", deliveryChargePaisa: 150_000, deliveryConfirmed: true, totalPaisa: 232_500 });
    const mail = await buildEmail("buyer.totalConfirmed", id, null);
    expect(mail?.subject).toMatch(/your total is confirmed$/);
    expect(mail?.text).toMatch(/Your total is confirmed: NPR\s2,325/);
    expect(mail?.text).toMatch(/NPR\s1,500/);
    expect(mail?.text).toMatch(new RegExp(`Pay now: http.*\\?t=${TOKEN}`));
  });
});

describe("without a usable link", () => {
  it("still sends, without a button, and says where to find the link", async () => {
    const id = await order({ status: "PAYMENT_VERIFIED", accessTokenSealed: undefined });
    await InvoiceModel.create({ invoiceNo: "INV-2026-12-00009", orderId: id, totalPaisa: 82_500 });
    const mail = await buildEmail("buyer.invoice", id, null);
    expect(mail?.text).toContain("Open your order with the link from your order confirmation email");
    expect(mail?.text).not.toContain("?t=");
  });

  it("sends nothing to a buyer who gave no email", async () => {
    const id = await order({ email: undefined, rejectionReason: "x" });
    expect(await buildEmail("buyer.paymentRejected", id, null)).toBeNull();
  });
});
