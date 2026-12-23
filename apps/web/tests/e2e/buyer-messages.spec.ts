import { expect, test, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";

/*
 * FR-15: on the admin order page, one button opens WhatsApp with the update that fits
 * the order's status, in the buyer's language: payment request, payment confirmed (with
 * the invoice number), ready for pickup, cancelled (with the reason).
 */

const order = (name: string, locale: "en" | "ne", fulfilment: "DELIVERY" | "PICKUP") => ({
  orderNo: `PITL-E2E-${randomBytes(4).toString("hex")}`,
  status: "PENDING_PAYMENT",
  locale,
  customerName: name,
  mobile: "9800000088",
  country: "NP",
  fulfilment,
  paymentMethod: "QR",
  items: [{ _id: new mongoose.Types.ObjectId(), productId: null, name: "Basmati rice", unit: "25 kg bag", quantity: 2, unitPricePaisa: 320_000, lineTotalPaisa: 640_000 }],
  subtotalPaisa: 640_000,
  deliveryChargePaisa: 0,
  deliveryConfirmed: true,
  totalPaisa: 640_000,
  accessTokenHash: randomBytes(32).toString("hex"),
  expiresAt: new Date(Date.now() + 24 * 3_600_000),
  createdAt: new Date(),
  updatedAt: new Date(),
});

const PICKUP_EN = order("Message Buyer Pickup", "en", "PICKUP");
const NEPALI = order("सन्देश परीक्षण", "ne", "DELIVERY");

test.beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI!);
  await mongoose.connection.collection("orders").insertMany([PICKUP_EN, NEPALI]);
});

test.afterAll(async () => {
  await mongoose.disconnect();
});

/** The WhatsApp button's number and filled-in text. */
async function whatsapp(page: Page, label: string): Promise<{ to: string; text: string }> {
  const link = page.getByRole("link", { name: label });
  await expect(link).toBeVisible();
  const url = new URL((await link.getAttribute("href"))!);
  expect(url.host).toBe("wa.me");
  return { to: url.pathname.slice(1), text: url.searchParams.get("text")! };
}

async function openOrder(page: Page, name: string) {
  await page.goto("/admin/orders?view=ALL");
  await page.getByRole("link", { name }).first().click();
  await page.waitForLoadState("networkidle");
}

test.beforeEach(async ({ page }) => {
  // The form streams in behind a placeholder copy; wait for the page to settle first.
  await page.goto("/admin/login", { waitUntil: "networkidle" });
  const visible = (sel: string) => page.locator(sel).filter({ visible: true });
  await visible("input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await visible("input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await visible("main button[type=submit]").click();
  await page.waitForURL(/\/admin$/);
});

test("the WhatsApp update follows the order from payment to pickup", async ({ page }) => {
  await openOrder(page, PICKUP_EN.customerName);
  const n = PICKUP_EN.orderNo;

  const request = await whatsapp(page, "Send payment request on WhatsApp");
  expect(request.to).toBe("9779800000088");
  expect(request.text).toMatch(new RegExp(`Total to pay: NPR\\s6,400\\. .*write ${n} in the payment remarks`));

  await page.getByLabel("Transaction ID").fill("E2E-TXN-MSG");
  await page.getByRole("button", { name: "Payment received" }).click();
  const verified = await whatsapp(page, "Tell the buyer the payment is confirmed");
  expect(verified.text).toMatch(new RegExp(`received your payment of NPR\\s6,400 for order ${n}`));
  // The invoice number is the one the admin page now shows.
  const invoiceNo = (await page.locator('main a[href$="/invoice"]').first().textContent())!.trim();
  expect(invoiceNo).toMatch(/^INV-/);
  expect(verified.text).toContain(`Your invoice ${invoiceNo} is on your order page.`);
  expect(verified.text).toContain("ready to collect");
  // The old payment request is gone once paid.
  await expect(page.getByRole("link", { name: "Send payment request on WhatsApp" })).toHaveCount(0);

  await page.getByRole("button", { name: "Start preparing" }).click();
  await expect(page.getByRole("button", { name: "Mark ready for pickup" })).toBeVisible();
  await page.getByRole("button", { name: "Mark ready for pickup" }).click();
  const ready = await whatsapp(page, "Tell the buyer it's ready for pickup");
  expect(ready.text).toContain(`Your order ${n} is ready for pickup.`);

  // Completed: nothing left to tell.
  await page.getByRole("button", { name: "Mark completed" }).click();
  await expect(page.getByRole("button", { name: "Mark completed" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /^(Send|Tell the buyer)/ })).toHaveCount(0);
});

test("a cancelled Nepali order gets the Nepali message with the reason", async ({ page }) => {
  await openOrder(page, NEPALI.customerName);

  const request = await whatsapp(page, "Send payment request on WhatsApp");
  expect(request.text).toContain(`तपाईंको अर्डर ${NEPALI.orderNo} पुष्टि भयो`);
  expect(request.text).toContain("६,४००");

  await page.locator("summary", { hasText: "Cancel order" }).click();
  await page.getByLabel("Reason").fill("सामान सकियो।");
  await page.getByRole("button", { name: "Cancel order" }).click();
  const cancelled = await whatsapp(page, "Tell the buyer it's cancelled");
  expect(cancelled.text).toContain(`तपाईंको अर्डर ${NEPALI.orderNo} रद्द गरिएको छ। कारण: सामान सकियो। `);
});
