import { expect, test, type Page } from "@playwright/test";

// Catalogue search and the admin-wide search, with suggestions as you type.
// Runs on the demo products the e2e runner seeds (Basmati Rice, TMT Bar 12 mm…).

test.use({ viewport: { width: 1280, height: 800 } });

const visible = (page: Page, selector: string) => page.locator(`${selector}:visible`);

test("catalogue search: any word order, words in the description, suggestions", async ({ page }) => {
  await page.goto("/en/products?q=rice%20basmati");
  await expect(page.getByRole("heading", { name: /Results for/ })).toContainText("1 product");
  await expect(page.getByRole("link", { name: /Basmati Rice/ }).first()).toBeVisible();

  await page.goto("/en/products?q=steel");
  await expect(page.getByRole("link", { name: /TMT Bar 12 mm/ }).first()).toBeVisible();

  // Suggestions in the header search.
  const box = visible(page, "header input[role=combobox]").first();
  await box.click();
  await box.pressSequentially("bas", { delay: 40 });
  await expect(box).toHaveAttribute("aria-expanded", "true");
  const list = page.getByRole("listbox").filter({ has: page.getByRole("option") }).first();
  await expect(list.getByRole("option", { name: /basmati rice/i }).first()).toBeVisible();

  // Down to the first suggested search, then Enter opens its results.
  await box.press("ArrowDown");
  await box.press("Enter");
  await page.waitForURL(/\/en\/products\?q=basmati/);
  await expect(page.getByRole("heading", { name: /Results for/ })).toBeVisible();
});

test("admin search: suggestions, pages and the results page", async ({ page }) => {
  await page.goto("/admin/login");
  await page.waitForLoadState("networkidle");
  await visible(page, "input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await visible(page, "input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await visible(page, "button[type=submit]").click();
  await page.waitForURL("**/admin");
  // The shortcut is attached once the page's scripts have run.
  await page.waitForLoadState("networkidle");

  // "/" focuses the sidebar search; typing lists the product.
  await page.getByRole("main").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("/");
  const box = page.locator("#admin-search-sidebar");
  await expect(box).toBeFocused();
  await box.pressSequentially("basm", { delay: 40 });
  const option = page.getByRole("option", { name: /Basmati Rice/ });
  await expect(option).toBeVisible();
  await option.click();
  await page.waitForURL(/\/admin\/products\/[a-f0-9]{24}$/);

  // Admin pages are found by the words people use for them.
  await page.goto("/admin/search?q=whatsapp");
  await expect(page.getByRole("region", { name: "Pages" }).getByRole("link", { name: "Settings" })).toBeVisible();

  // Enter without picking a suggestion opens the full results page.
  await page.goto("/admin/search");
  const pageBox = page.locator("#admin-search-page");
  await pageBox.fill("tmt 12");
  await pageBox.press("Enter");
  await page.waitForURL(/\/admin\/search\?q=tmt/);
  await expect(page.getByRole("region", { name: "Products" }).getByRole("link", { name: "TMT Bar 12 mm" })).toBeVisible();
});
