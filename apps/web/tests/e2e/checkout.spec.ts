import { expect, test, type Browser, type Page } from "@playwright/test";
import mongoose from "mongoose";
import en from "../../src/i18n/dictionaries/en.json" with { type: "json" };
import ne from "../../src/i18n/dictionaries/ne.json" with { type: "json" };
import { addDays, formatDay, nepalToday, parseDay } from "../../src/lib/calendar-day";
import { clickUntilAdded } from "./helpers";

// Labels come from the dictionaries, so rewording a button doesn't break the tests.
type Dict = typeof en;
const DICT: Record<"en" | "ne", Dict> = { en, ne: ne as Dict };

const BASMATI = "/products/grocery/basmati-rice-25kg"; // NPR 3,200, open for export in the test database
const LED_BULB = "/products/electrical/led-bulb-9w"; // NPR 180, Nepal only

async function addToCart(page: Page, lang: "en" | "ne", path: string) {
  await page.goto(`/${lang}${path}`, { waitUntil: "networkidle" });
  await clickUntilAdded(page, DICT[lang].products.add, DICT[lang].products.added);
}

async function fillCheckout(
  page: Page,
  fields: { country?: string; name: string; phone: string; email?: string; address: string; city?: string },
) {
  if (fields.country) await page.locator("select[name=country]").selectOption(fields.country);
  await page.locator("input[name=name]").fill(fields.name);
  await page.locator("input[name=phone]").fill(fields.phone);
  if (fields.email) await page.locator("input[name=email]").fill(fields.email);
  // Abroad, delivery is the only option and the choice is a hidden field.
  const delivery = page.locator("input[type=radio][name=fulfilment][value=DELIVERY]");
  if (await delivery.count()) await delivery.check();
  await page.locator("input[name=address]").fill(fields.address);
  if (fields.city) await page.locator("input[name=city]").fill(fields.city);
  await page.locator("input[name=whatsappConsent]").check();
  await page.locator("input[name=termsAccepted]").check();
}

/** The owner, signed in to the admin in a page of their own. */
async function adminPage(browser: Browser): Promise<Page> {
  const admin = await browser.newPage();
  await admin.goto("/admin/login");
  await admin.locator("input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await admin.locator("input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await admin.locator("main button[type=submit]").click();
  await admin.waitForURL(/\/admin$/);
  return admin;
}

/** Places the order and returns the buyer's private order page URL. */
async function placeOrder(page: Page, lang: "en" | "ne"): Promise<string> {
  await page.getByRole("button", { name: DICT[lang].checkout.placeOrder }).click();
  await page.waitForURL(/\/order\/PITL-\d{4}-\d{2}-\d{5}\?t=/);
  return page.url();
}

test("Nepal order in English: pay by QR, admin verifies, buyer gets the invoice", async ({ page, browser }) => {
  const t = DICT.en;
  await addToCart(page, "en", BASMATI);
  await page.goto("/en/checkout");
  await fillCheckout(page, { name: "E2E Buyer Nepal", phone: "9800000001", email: "buyer@example.com", address: "Ward 5, Kapilvastu" });
  const orderUrl = await placeOrder(page, "en");
  const orderNo = orderUrl.match(/PITL-\d{4}-\d{2}-\d{5}/)![0];

  await expect(page.getByText(t.order.status.PENDING_PAYMENT).first()).toBeVisible();
  await expect(page.getByText(/NPR\s3,200/).first()).toBeVisible();

  // The buyer sends the transaction ID from their payment app.
  await page.getByLabel(t.order.refLabel).fill("E2E-TXN-0001");
  await page.getByRole("button", { name: t.order.refSubmit }).click();
  await expect(page.getByText(t.order.status.PAYMENT_SUBMITTED).first()).toBeVisible();

  // The owner checks the bank app and marks the payment as received.
  const admin = await adminPage(browser);
  await admin.goto("/admin/orders");
  await admin.getByRole("link", { name: "E2E Buyer Nepal" }).first().click();
  await expect(admin.getByText(orderNo).first()).toBeVisible();
  admin.once("dialog", (d) => d.accept());
  await admin.getByRole("button", { name: "Payment received" }).click();
  // Other tests may have issued invoices first, so read the number rather than assume 00001.
  const invoiceLink = admin.locator('main a[href$="/invoice"]').first();
  await expect(invoiceLink).toHaveText(/^INV-\d{4}-\d{2}-\d{5}$/);
  const invoiceNo = (await invoiceLink.textContent())!.trim();
  await admin.close();

  // The buyer gave an email, but email is not set up in these tests, so no invoice email is
  // queued: it could never be sent (FR-10; queuing once it is set up is in tests/unit/outbox-email.test.ts).
  await mongoose.connect(process.env.MONGODB_URI!);
  const order = await mongoose.connection.collection("orders").findOne({ orderNo });
  const jobs = await mongoose.connection.collection("outboxjobs").find({ key: { $regex: `^buyer\\.invoice:${order!._id}:` } }).toArray();
  await mongoose.disconnect();
  expect(jobs).toHaveLength(0);

  // The buyer's page now links to the same invoice.
  await page.goto(orderUrl);
  await expect(page.getByText(t.order.status.PAYMENT_VERIFIED).first()).toBeVisible();
  // Paid: the totals are final and match the invoice (no delivery charge was set).
  await expect(page.getByText(t.order.toConfirm)).toHaveCount(0);
  await expect(page.getByText(t.order.totalConfirmed).first()).toBeVisible();
  await page.getByRole("link", { name: t.order.viewInvoice }).click();
  // The order page shows the invoice and order numbers too, so wait for the invoice page itself.
  await page.waitForURL(/\/invoice(\?|$)/, { timeout: 60_000 });
  await expect(page.getByText(invoiceNo).first()).toBeVisible();
  await expect(page.getByText(orderNo).first()).toBeVisible();
  await expect(page.getByText("3,200.00", { exact: true }).filter({ visible: true }).first()).toBeVisible();
});

test("Order from India in Nepali: a Nepal-only product is refused", async ({ page }) => {
  const t = DICT.ne;
  await addToCart(page, "ne", LED_BULB);
  await page.goto("/ne/checkout");
  await page.locator("select[name=country]").selectOption("IN");
  await expect(page.getByText(t.checkout.notForExport).first()).toBeVisible();
  await expect(page.getByText(t.checkout.fixCart).first()).toBeVisible();

  // Trying anyway keeps the buyer on checkout, says why, and takes them to the item to remove.
  await fillCheckout(page, { name: "E2E Buyer India", phone: "+91 98000 00001", address: "Station Road", city: "Gorakhpur" });
  await page.getByRole("button", { name: t.checkout.placeOrder }).click();
  await expect(page.getByRole("alert").filter({ hasText: t.checkout.fixCart })).toBeVisible();
  await expect(page.locator("[data-blocked-item]").first()).toBeFocused();
  await expect(page).toHaveURL(/\/ne\/checkout/);
});

test("Order from India in Nepali: waits for the owner to confirm freight before payment", async ({ page }) => {
  const t = DICT.ne;
  await addToCart(page, "ne", BASMATI);
  await page.goto("/ne/checkout");
  await fillCheckout(page, {
    country: "IN",
    name: "E2E Buyer India",
    phone: "+91 98000 00002",
    address: "Station Road",
    city: "Gorakhpur",
  });
  await placeOrder(page, "ne");

  await expect(page.getByText(t.order.status.AWAITING_CONFIRMATION).first()).toBeVisible();
  await expect(page.getByText(t.order.awaitingTitle).first()).toBeVisible();
  // No QR yet: payment waits until freight and the final total are confirmed.
  await expect(page.getByLabel(t.order.refLabel)).toHaveCount(0);
  await expect(page.getByText("रु. ३,२००").first()).toBeVisible();
});

test("Preferred date and terms: a past date is refused, the chosen one reaches the buyer and the owner", async ({ page, browser }) => {
  const t = DICT.en;
  await addToCart(page, "en", BASMATI);
  await page.goto("/en/checkout");
  await page.locator("input[type=radio][name=fulfilment][value=PICKUP]").check();
  await page.locator("input[name=name]").fill("E2E Buyer Date");
  await page.locator("input[name=phone]").fill("9800000003");

  // The date field follows the delivery choice, and the terms open in a new tab.
  const date = page.getByLabel(t.checkout.preferredDatePickup);
  await expect(date).toHaveAttribute("min", nepalToday());
  const terms = page.getByRole("link", { name: t.checkout.termsLink });
  await expect(terms).toHaveAttribute("href", "/en/legal/terms");
  await expect(terms).toHaveAttribute("target", "_blank");

  // Yesterday and an unticked terms box are both refused, with the reasons on the fields.
  await date.fill(addDays(nepalToday(), -1));
  await page.locator("input[name=whatsappConsent]").check();
  await page.getByRole("button", { name: t.checkout.placeOrder }).click();
  await expect(page.getByText(t.checkout.errors.date)).toBeVisible();
  await expect(page.locator("input[name=termsAccepted]")).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL(/\/en\/checkout/);

  const wanted = addDays(nepalToday(), 10);
  const shown = formatDay(parseDay(wanted)!);
  await date.fill(wanted);
  await page.locator("input[name=termsAccepted]").check();
  const orderUrl = await placeOrder(page, "en");
  const orderNo = orderUrl.match(/PITL-\d{4}-\d{2}-\d{5}/)![0];

  const buyerRow = page.locator("dl > div").filter({ hasText: t.order.preferredDate });
  await expect(buyerRow).toContainText(shown);

  const admin = await adminPage(browser);
  await admin.goto(`/admin/orders?view=ALL&q=${orderNo}`);
  await admin.getByRole("link", { name: "E2E Buyer Date" }).first().click();
  await expect(admin.getByText(orderNo).first()).toBeVisible();
  await expect(admin.locator("main")).toContainText(`Preferred pickup date${shown}`);
  await expect(admin.locator("main")).toContainText("Agreed at checkoutTerms and refund policy, WhatsApp contact");
  await admin.close();
});
