import { expect, test, type Page } from "@playwright/test";

/*
 * Admin list filters apply as soon as an option is picked, without pressing Filter or Apply,
 * keep the other filters, and show the current values again after Clear filters.
 * Read-only: uses the seeded demo catalogue and changes nothing.
 */

const visible = (page: Page, selector: string) => page.locator(`${selector}:visible`);

async function signIn(page: Page) {
  await page.goto("/admin/login", { waitUntil: "networkidle" });
  await visible(page, "input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await visible(page, "input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await visible(page, "main button[type=submit]").click();
  await page.waitForURL("**/admin");
}

const countLine = (page: Page) => visible(page, "main p").filter({ hasText: /^\d+ products?/ }).first();

test("products: category and status apply on pick, Clear filters resets them", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/products", { waitUntil: "networkidle" });
  await expect(countLine(page)).toHaveText(/^15 products$/);

  const category = visible(page, "select[name=category]");
  await category.selectOption({ label: "Grocery & Grains" });
  await page.waitForURL(/[?&]category=[0-9a-f]{24}/);
  await expect(countLine(page)).toHaveText(/^4 products match these filters$/);

  const status = visible(page, "select[name=status]");
  await status.selectOption("DRAFT");
  // The category picked before is kept.
  await page.waitForURL(/category=[0-9a-f]{24}.*status=DRAFT|status=DRAFT.*category=/);
  await expect(countLine(page)).toHaveText(/^0 products match these filters$/);
  await expect(category).toHaveValue(/^[0-9a-f]{24}$/);

  await visible(page, "a").filter({ hasText: "Clear filters" }).first().click();
  await page.waitForURL(/\/admin\/products$/);
  await expect(countLine(page)).toHaveText(/^15 products$/);
  await expect(visible(page, "select[name=category]")).toHaveValue("");
  await expect(visible(page, "select[name=status]")).toHaveValue("");
});

test("orders: payment method applies on pick and keeps the tab", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/orders?view=ALL", { waitUntil: "networkidle" });
  await visible(page, "select[name=method]").selectOption("CASH");
  await page.waitForURL(/view=ALL.*method=CASH|method=CASH.*view=ALL/);
  await expect(visible(page, "select[name=method]")).toHaveValue("CASH");
});
