import { expect, test, type Page } from "@playwright/test";
import { clickUntilAdded } from "./helpers";
import en from "../../src/i18n/dictionaries/en.json" with { type: "json" };

/*
 * FR-16 / FR-18: the owner corrects an order before confirming its payment (a discount
 * agreed on WhatsApp, an item out of stock), and the buyer's page and invoice follow.
 */

const BASMATI = "/en/products/grocery/basmati-rice-25kg"; // NPR 3,200
const LED_BULB = "/en/products/electrical/led-bulb-9w"; // NPR 180

async function addToCart(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
  await clickUntilAdded(page, en.products.add, en.products.added);
}

const shown = (page: Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first();

test("correct an order before payment: buyer page and invoice use the new figures", async ({ page, browser }) => {
  // A Nepal order for 1 bag of rice and 1 bulb: NPR 3,380.
  await addToCart(page, BASMATI);
  await addToCart(page, LED_BULB);
  await page.goto("/en/checkout");
  await page.locator("input[name=name]").fill("E2E Buyer Correction");
  await page.locator("input[name=phone]").fill("9800000009");
  await page.locator("input[type=radio][name=fulfilment][value=DELIVERY]").check();
  await page.locator("input[name=address]").fill("Ward 5, Kapilvastu");
  await page.locator("input[name=whatsappConsent]").check();
  await page.locator("input[name=estimateAccepted]").check();
  await page.getByRole("button", { name: en.checkout.placeOrder }).click();
  await page.waitForURL(/\/order\/PITL-\d{4}-\d{2}-\d{5}\?t=/);
  const orderUrl = page.url();
  await expect(shown(page, /NPR\s3,380/)).toBeVisible();

  // The buyer reports a payment of NPR 6,000: two bags at an agreed NPR 3,000, no bulb.
  await page.getByLabel(en.order.refLabel).fill("E2E-TXN-EDIT");
  await page.getByRole("button", { name: en.order.refSubmit }).click();
  await expect(shown(page, en.order.status.PAYMENT_SUBMITTED)).toBeVisible();

  const admin = await browser.newPage();
  await admin.goto("/admin/login");
  await admin.locator("input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await admin.locator("input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await admin.locator("main button[type=submit]").click();
  await admin.waitForURL(/\/admin$/);
  await admin.goto("/admin/orders");
  await admin.getByRole("link", { name: "E2E Buyer Correction" }).first().click();
  await admin.waitForLoadState("networkidle");

  await admin.getByRole("button", { name: "Correct items" }).click();
  const form = admin.locator("form").filter({ has: admin.getByRole("button", { name: "Save corrections" }) });
  await expect(form.getByText("The buyer already sent a payment ID")).toBeVisible();
  const rice = form.locator("li").filter({ hasText: /Basmati/i });
  const bulb = form.locator("li").filter({ hasText: /LED/i });

  // Bad input stays in the browser, with the cursor on the first problem.
  await rice.getByLabel("Quantity").fill("0");
  await form.getByRole("button", { name: "Save corrections" }).click();
  await expect(rice.getByText("Enter a quantity above 0.")).toBeVisible();
  await expect(rice.getByLabel("Quantity")).toBeFocused();

  await rice.getByLabel("Quantity").fill("2");
  await rice.getByLabel("Price per unit (NPR)").fill("3,000");
  await bulb.getByRole("button", { name: /Remove this item/ }).click();
  await expect(form.getByText("NPR 6,000").first()).toBeVisible(); // new total, before saving

  // A reason is required.
  await form.getByRole("button", { name: "Save corrections" }).click();
  await expect(form.getByText("Say why, so the team and the buyer know.")).toBeVisible();
  await form.getByLabel("Reason").fill("Discount agreed on WhatsApp; bulb out of stock");
  await form.getByRole("button", { name: "Save corrections" }).click();
  await expect(admin.getByText(/^Items corrected\./)).toBeVisible();

  // The order and its history show the correction.
  await expect(admin.getByRole("cell", { name: /LED/i })).toHaveCount(0);
  await expect(admin.getByText(/corrected the items: .*Basmati.*quantity .*→.*price NPR 3,200 → NPR 3,000; removed .*LED/i)).toBeVisible();
  await expect(admin.getByText("Discount agreed on WhatsApp; bulb out of stock")).toBeVisible();

  // The buyer's page shows the corrected total, and nothing of the old one.
  await page.goto(orderUrl);
  await expect(shown(page, /NPR\s6,000/)).toBeVisible();
  await expect(page.getByText(/3,380/)).toHaveCount(0);

  // Confirming the payment issues the invoice from the corrected lines; no more corrections.
  admin.once("dialog", (d) => d.accept());
  await admin.getByRole("button", { name: "Payment received" }).click();
  await expect(admin.getByText(/INV-\d{4}-\d{2}-\d{5}/).first()).toBeVisible();
  await expect(admin.getByRole("button", { name: "Correct items" })).toHaveCount(0);
  await admin.close();

  await page.goto(orderUrl);
  await page.getByRole("link", { name: en.order.viewInvoice }).click();
  await page.waitForURL(/\/invoice(\?|$)/, { timeout: 60_000 });
  await expect(shown(page, "6,000.00")).toBeVisible();
  await expect(page.getByText(/LED/i)).toHaveCount(0);
  await expect(page.getByText(/3,380/)).toHaveCount(0); // neither the total nor the amount paid
});
