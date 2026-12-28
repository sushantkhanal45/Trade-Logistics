import { expect, test, type Browser, type Page } from "@playwright/test";
import ne from "../../src/i18n/dictionaries/ne.json" with { type: "json" };

/*
 * PRD FR-04: "Customers can order through WhatsApp or through the website cart. A bill is
 * issued for every order." Staff enter the WhatsApp order in the admin; it gets the same
 * order page, QR payment and invoice as a website order. The buyer's link is shown once,
 * and a new one can be made later (the old one then stops working).
 */

async function adminPage(browser: Browser) {
  const admin = await browser.newPage();
  await admin.goto("/admin/login");
  await admin.locator("input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await admin.locator("input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await admin.locator("main button[type=submit]").click();
  await admin.waitForURL(/\/admin$/);
  return admin;
}

/** Picks the first catalogue product whose option text matches, and returns its prefilled price. */
async function pickProduct(admin: Page, item: number, name: RegExp) {
  const select = admin.getByLabel(`Item ${item}`, { exact: true });
  const value = await select.locator("option", { hasText: name }).first().getAttribute("value");
  await select.selectOption(value!);
  return admin.locator("li", { has: select }).getByLabel("Price per unit");
}

test("a WhatsApp order gets an order page, QR payment and an invoice", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const admin = await adminPage(browser);
  await admin.goto("/admin/orders");
  await admin.getByRole("link", { name: /Add WhatsApp order|Add order/ }).click();
  await expect(admin.getByRole("heading", { name: "Add WhatsApp order" })).toBeVisible({ timeout: 60_000 });

  // Saving an empty form points at what's missing, without reaching the server.
  const save = admin.getByRole("button", { name: "Save order" });
  await expect(async () => {
    await save.click();
    await expect(admin.getByText("Please fix the highlighted fields.")).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  await expect(admin.getByText("Pick a product, or Other item to type one.")).toBeVisible();
  await expect(admin.getByLabel("Name", { exact: true })).toHaveAttribute("aria-invalid", "true");

  // The buyer, who wrote in Nepali.
  await admin.getByLabel("Name", { exact: true }).fill("WhatsApp Buyer");
  await admin.getByLabel("Mobile").fill("9800000055");
  await admin.getByLabel("नेपाली (Nepali)").check();

  // A catalogue product brings its estimated price; the agreed price replaces it.
  const price = await pickProduct(admin, 1, /Basmati/i);
  await expect(price).not.toHaveValue("");
  await price.fill("3000");
  await admin.locator("li", { has: admin.getByLabel("Item 1", { exact: true }) }).getByLabel("Quantity").fill("2");

  // An item not in the catalogue, typed in by hand.
  await admin.getByRole("button", { name: "Add another item" }).click();
  await admin.getByLabel("Item 2", { exact: true }).selectOption("other");
  await admin.getByLabel("Item name", { exact: true }).fill("Mustard oil");
  await admin.getByLabel("Unit", { exact: true }).fill("litre");
  await admin.locator("li", { has: admin.getByLabel("Item 2", { exact: true }) }).getByLabel("Price per unit").fill("350");

  await admin.getByLabel("Delivery location").fill("Ward 3, Taulihawa, Kapilvastu");
  await admin.getByLabel(/Delivery charge/).fill("150");
  // 2 × 3,000 + 1 × 350 + 150 delivery.
  await expect(admin.getByText("NPR 6,500", { exact: true })).toBeVisible();

  await save.click();
  const saved = admin.getByRole("heading", { name: /^Order PITL-\d{4}-\d{2}-\d{5} saved$/ });
  await expect(saved).toBeVisible({ timeout: 60_000 });
  const orderNo = (await saved.textContent())!.match(/PITL-\d{4}-\d{2}-\d{5}/)![0];
  await expect(admin.getByRole("region", { name: /^Notifications/ }).getByText(`Order ${orderNo} saved`)).toBeVisible();
  const link = await admin.getByLabel("Buyer's link").inputValue();
  expect(link).toMatch(new RegExp(`/ne/order/${orderNo}\\?t=`));
  const send = admin.getByRole("link", { name: "Send to buyer on WhatsApp" });
  await expect(send).toHaveAttribute("href", /^https:\/\/wa\.me\/9779800000055\?text=/);
  expect(decodeURIComponent((await send.getAttribute("href"))!)).toContain(link);

  // The buyer opens the link: their order, in Nepali, waiting for payment by QR.
  const buyerPath = new URL(link).pathname + new URL(link).search;
  await page.goto(buyerPath);
  await expect(page.getByText(ne.order.status.PENDING_PAYMENT).first()).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(orderNo).first()).toBeVisible();

  // The admin sees where it came from, confirms the payment and the invoice is issued.
  await admin.getByRole("link", { name: "Open the order" }).click();
  await expect(admin.getByText("WhatsApp order, entered").first()).toBeVisible({ timeout: 60_000 });
  await expect(admin.getByText("Mustard oil").first()).toBeVisible();
  await expect(admin.getByText("entered the order from WhatsApp")).toBeVisible();
  // The buyer paid and sent the transaction ID in the chat, so staff enter it themselves.
  await admin.getByLabel("Transaction ID").fill("WA-TXN-0001");
  admin.once("dialog", (d) => d.accept());
  await admin.getByRole("button", { name: "Payment received" }).click();
  await expect(admin.locator('main a[href$="/invoice"]').first()).toHaveText(/^INV-\d{4}-\d{2}-\d{5}$/);

  await page.goto(buyerPath);
  await expect(page.getByText(ne.order.status.PAYMENT_VERIFIED).first()).toBeVisible();
  await expect(page.getByRole("link", { name: ne.order.viewInvoice })).toBeVisible();

  // A new link for the buyer replaces the old one, after a dialog says the old one stops working.
  await admin.getByRole("button", { name: "New link for the buyer" }).click();
  const ask = admin.getByRole("alertdialog", { name: "Make a new link for the buyer?" });
  await expect(ask).toContainText("Their current link will stop working.");
  await ask.getByRole("button", { name: "Make new link" }).click();
  await expect(admin.getByRole("region", { name: /^Notifications/ }).getByText("New link ready. The old one no longer works.")).toBeVisible();
  const fresh = await admin.getByLabel("New link for the buyer", { exact: true }).inputValue();
  expect(fresh).not.toBe(link);
  await expect(admin.getByText(/made a new link for the buyer/)).toBeVisible();
  await admin.close();

  // The page streams, so the status is already sent; the old link shows "not found" instead of the order.
  await page.goto(buyerPath);
  await expect(page.getByRole("heading", { level: 1, name: ne.notFound.title })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(orderNo)).toHaveCount(0);
  await page.goto(new URL(fresh).pathname + new URL(fresh).search);
  await expect(page.getByText(ne.order.status.PAYMENT_VERIFIED).first()).toBeVisible({ timeout: 60_000 });
});

test("from abroad without agreed freight, the order waits for confirmation", async ({ browser }) => {
  test.setTimeout(180_000);
  const admin = await adminPage(browser);
  await admin.goto("/admin/orders/new");
  await expect(admin.getByRole("heading", { name: "Add WhatsApp order" })).toBeVisible({ timeout: 60_000 });

  await admin.getByLabel("Country").selectOption("IN");
  // Pickup is only in Nepal, so abroad there's no choice to make.
  await expect(admin.getByText("Pickup from Kapilvastu")).toHaveCount(0);
  await admin.getByLabel("Name", { exact: true }).fill("WhatsApp Buyer India");
  await admin.getByLabel("Mobile").fill("+91 98765 43210");
  const price = await pickProduct(admin, 1, /Basmati/i);
  await price.fill("3000");

  // A city is needed abroad; the shared checkout rules say so.
  const save = admin.getByRole("button", { name: "Save order" });
  await expect(async () => {
    await save.click();
    await expect(admin.getByLabel("City")).toHaveAttribute("aria-invalid", "true", { timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  await admin.getByLabel("Address", { exact: true }).fill("Civil Lines");
  await admin.getByLabel("City").fill("Gorakhpur");
  await expect(admin.getByText("To be confirmed")).toBeVisible();
  await save.click();

  await expect(admin.getByRole("heading", { name: /^Order PITL-.* saved$/ })).toBeVisible({ timeout: 60_000 });
  await admin.getByRole("link", { name: "Open the order" }).click();
  await expect(admin.getByText("Total to confirm").first()).toBeVisible({ timeout: 60_000 });
  await admin.close();
});
