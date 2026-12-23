import { expect, test, type Browser } from "@playwright/test";
import { createHash, randomBytes, randomInt } from "node:crypto";
import mongoose from "mongoose";
import en from "../../src/i18n/dictionaries/en.json" with { type: "json" };
import ne from "../../src/i18n/dictionaries/ne.json" with { type: "json" };

/*
 * PRD FR-14: unpaid QR orders expire after the payment window; the buyer can still pay by
 * contacting the firm. Past the deadline the buyer's page withdraws the QR and points to
 * WhatsApp, and the admin can give them more time, which brings the QR back.
 */

function expiredOrder(name: string, locale: "en" | "ne") {
  const token = randomBytes(24).toString("base64url");
  const doc = {
    // Real order numbers count up from 00001; 9xxxx keeps these clear of them.
    orderNo: `PITL-2026-12-9${String(randomInt(10_000)).padStart(4, "0")}`,
    status: "PENDING_PAYMENT",
    locale,
    customerName: name,
    mobile: "9800000077",
    country: "NP",
    fulfilment: "PICKUP",
    paymentMethod: "QR",
    items: [{ _id: new mongoose.Types.ObjectId(), productId: null, name: "Basmati rice", unit: "25 kg bag", quantity: 1, unitPricePaisa: 320_000, lineTotalPaisa: 320_000 }],
    subtotalPaisa: 320_000,
    deliveryChargePaisa: 0,
    deliveryConfirmed: true,
    totalPaisa: 320_000,
    accessTokenHash: createHash("sha256").update(token).digest("hex"),
    expiresAt: new Date(Date.now() - 60_000),
    createdAt: new Date(Date.now() - 25 * 3_600_000),
    updatedAt: new Date(),
  };
  return { doc, url: `/${locale}/order/${doc.orderNo}?t=${token}` };
}

const ENGLISH = expiredOrder("Expiry Buyer English", "en");
const NEPALI = expiredOrder("म्याद परीक्षण", "ne");

test.beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI!);
  await mongoose.connection.collection("orders").insertMany([ENGLISH.doc, NEPALI.doc]);
});

test.afterAll(async () => {
  await mongoose.disconnect();
});

async function adminPage(browser: Browser) {
  const admin = await browser.newPage();
  await admin.goto("/admin/login");
  await admin.locator("input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await admin.locator("input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await admin.locator("main button[type=submit]").click();
  await admin.waitForURL(/\/admin$/);
  return admin;
}

test("past the deadline the QR is withdrawn; more time from the admin brings it back", async ({ page, browser }) => {
  const o = en.order;
  await page.goto(ENGLISH.url);
  await expect(page.getByRole("heading", { name: o.expiredTitle })).toBeVisible();
  await expect(page.getByText(o.statusOverdue).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: o.payTitle })).toHaveCount(0);
  // Always a way to ask: WhatsApp when a number is set, the contact page otherwise.
  const notice = page.locator("section").filter({ has: page.getByRole("heading", { name: o.expiredTitle }) });
  const ask = notice.getByRole("link", { name: new RegExp(`^(${o.expiredCta}|${o.expiredContactCta})$`) });
  await expect(ask).toBeVisible();
  const href = (await ask.getAttribute("href"))!;
  if (href.includes("wa.me")) expect(decodeURIComponent(href)).toContain(o.whatsappExpired);
  else expect(href).toBe("/en/contact");
  // A buyer who paid just in time can still send the transaction ID.
  await expect(page.getByLabel(o.refLabel)).toBeVisible();

  const admin = await adminPage(browser);
  await admin.goto(`/admin/orders?view=ALL&q=${ENGLISH.doc.orderNo}`);
  await admin.getByRole("link", { name: ENGLISH.doc.customerName }).first().click();
  await expect(admin.getByText("(overdue)")).toBeVisible();
  await admin.getByRole("button", { name: /more hours to pay/ }).click();
  await expect(admin.getByText(/more hours to pay and sees the QR again/)).toBeVisible();
  await expect(admin.getByText(/gave the buyer \d+ more hours to pay/)).toBeVisible();
  await expect(admin.getByRole("button", { name: /more hours to pay/ })).toHaveCount(0);
  await admin.close();

  await page.reload();
  await expect(page.getByRole("heading", { name: o.payTitle })).toBeVisible();
  await expect(page.getByRole("heading", { name: o.expiredTitle })).toHaveCount(0);
  await expect(page.getByText(/^Please pay by \d{1,2} \w{3} \d{4}, \d{2}:\d{2}\.$/)).toBeVisible();
  await expect(page.getByText(o.status.PENDING_PAYMENT).first()).toBeVisible();
});

test("the Nepali buyer page shows the notice in Nepali", async ({ page }) => {
  await page.goto(NEPALI.url);
  await expect(page.getByRole("heading", { name: ne.order.expiredTitle })).toBeVisible();
  await expect(page.getByText(ne.order.statusOverdue).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: ne.order.payTitle })).toHaveCount(0);
});
