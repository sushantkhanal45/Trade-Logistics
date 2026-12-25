import { expect, test, type Page } from "@playwright/test";
import en from "../../src/i18n/dictionaries/en.json" with { type: "json" };
import { clickUntilAdded } from "./helpers";

/*
 * Doing the same thing twice in one visit, moving by links only. Next.js keeps a page's state
 * after you leave it, so a finished form must not greet the buyer with its old result.
 */
const visible = (page: Page, selector: string) => page.locator(`${selector}:visible`);

/**
 * Adds the first product of a category from its list, reached by links: a page load would
 * hide the bug, and so would a long detour, since only the last few pages are kept.
 */
async function addByLinks(page: Page, category: string) {
  await visible(page, `header a[href="/en/products"]`).first().click();
  await visible(page, `main a[href="/en/products/${category}"]`).first().click();
  await page.waitForURL(`**/en/products/${category}`);
  await visible(page, "main article button").filter({ hasText: en.products.add }).first().click();
  await visible(page, `header a[href="/en/cart"]`).first().click();
  await page.waitForURL("**/en/cart");
}

test("sending the cart as a form twice gives a new form and a new number", async ({ page }) => {
  await page.goto("/en/products/grocery/basmati-rice-25kg", { waitUntil: "networkidle" });
  await clickUntilAdded(page, en.products.add, en.products.added);
  await visible(page, `header a[href="/en/cart"]`).first().click();

  const sendCart = async (...products: string[]) => {
    await visible(page, `a[href*="from=cart"]`).first().click();
    const message = visible(page, "main textarea[name=message]");
    for (const p of products) await expect(message).toHaveValue(new RegExp(p));
    await visible(page, "main input[name=name]").fill("E2E Repeat");
    await visible(page, "main input[name=mobile]").fill("9800000077");
    await visible(page, "main button[type=submit]").filter({ hasText: en.contact.submit }).click();
    const ref = visible(page, "main p").filter({ hasText: /^INQ-\d{4}-\d{2}-\d{5}$/ });
    await expect(ref).toBeVisible();
    return ref.textContent();
  };

  const first = await sendCart("Basmati");
  await addByLinks(page, "electrical");
  const second = await sendCart("Basmati", "LED|Copper");
  expect(second).not.toBe(first);
});

test("a second order in the same visit keeps its cart and gets its own order", async ({ page }) => {
  await page.goto("/en/products/grocery/basmati-rice-25kg", { waitUntil: "networkidle" });
  await clickUntilAdded(page, en.products.add, en.products.added);
  await visible(page, `header a[href="/en/cart"]`).first().click();

  const order = async (phone: string) => {
    await visible(page, `main a[href="/en/checkout"]`).first().click();
    await page.waitForURL("**/en/checkout");
    await visible(page, "main input[name=name]").fill("E2E Repeat Order");
    await visible(page, "main input[name=phone]").fill(phone);
    await visible(page, "main input[name=fulfilment][value=PICKUP]").check();
    await visible(page, "main input[name=whatsappConsent]").check();
    await visible(page, "main input[name=termsAccepted]").check();
    await visible(page, "main button").filter({ hasText: en.checkout.placeOrder }).click();
    await page.waitForURL(/\/order\/PITL-/);
    return /PITL-\d{4}-\d{2}-\d{5}/.exec(page.url())![0];
  };

  const first = await order("9800000078");
  await addByLinks(page, "electrical");
  const second = await order("9800000079");
  expect(second).not.toBe(first);
});
