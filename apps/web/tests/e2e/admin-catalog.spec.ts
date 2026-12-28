import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import en from "../../src/i18n/dictionaries/en.json" with { type: "json" };

/*
 * Catalogue admin in the browser, on a phone-sized screen (the owner works from a
 * phone). These tests only create and remove their own category and products, so the
 * demo catalogue the checkout tests rely on stays as it is.
 */

test.use({ viewport: { width: 360, height: 780 } });

// Admin pages keep the previous page's form mounted but hidden, so match visible elements only.
const visible = (page: Page, selector: string) => page.locator(`${selector}:visible`);

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.waitForLoadState("networkidle");
  await visible(page, "input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await visible(page, "input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await visible(page, "button[type=submit]").click();
  await page.waitForURL("**/admin");
}

test("category: add, rename, refuse a taken URL name, delete", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/categories/new");
  const form = page.locator("form:visible:has(input[name=slug])");

  await form.locator("input[name=nameEn]").fill("Spices & Herbs");
  await expect(form.locator("input[name=slug]")).toHaveValue("spices-herbs");
  await form.locator("label:has(input[name=icon][value=sprout])").click();
  await form.locator("button[type=submit]").click();
  await page.waitForURL(/\/admin\/categories\/[a-f\d]{24}\?created=1/);
  await expect(visible(page, "[role=status]").first()).toContainText("Category created");

  await form.locator("input[name=slug]").fill("grocery");
  await form.locator("button[type=submit]").click();
  await expect(visible(page, "[id$=slug-error]")).toHaveText("Another category already uses this URL name.");

  await form.locator("input[name=slug]").fill("spices-herbs");
  await form.locator("input[name=nameNe]").fill("मसला");
  await form.locator("button[type=submit]").click();
  await expect(form.getByText(/^Saved at/)).toBeVisible();

  const aside = page.locator("main aside:visible");
  await aside.getByRole("button", { name: "Delete category" }).click();
  await page.getByRole("alertdialog", { name: "Delete the category “Spices & Herbs”?" }).getByRole("button", { name: "Yes, delete it" }).click();
  await page.waitForURL("**/admin/categories?deleted=1");
  await expect(visible(page, "main table, main ul").first()).not.toContainText("Spices & Herbs");
});

test("product: add one on a phone, then delete it", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/products");
  await page.getByRole("link", { name: "Add product" }).click();
  await page.waitForURL("**/admin/products/new");

  const form = page.locator("form:visible:has(input[name=slug])");
  await expect(form.locator("input[name=slug]")).toHaveAttribute("autocapitalize", "none");
  await form.locator("input[name=nameEn]").fill("Test Sugar 50 kg");
  await form.locator("select[name=categoryId]").selectOption({ label: "Grocery & Grains" });
  await form.locator("input[name=unit]").fill("bag");
  await form.locator("input[name=price]").fill("4200");
  // "Create product" publishes it; "Save as draft" would keep it off the website.
  await visible(page, "button[type=submit]").filter({ hasText: "Create product" }).click();
  await page.waitForURL(/\/admin\/products\/[a-f\d]{24}\?created=1/);

  const live = await page.request.get("/en/products/grocery/test-sugar-50-kg");
  expect(await live.text()).toContain("Test Sugar 50 kg");

  // Delete asks in a dialog in the middle of the screen. Focus starts on "Keep it"; Escape backs out.
  const aside = page.locator("main aside:visible");
  const dialog = page.getByRole("alertdialog", { name: "Delete “Test Sugar 50 kg”?" });
  await aside.getByRole("button", { name: "Delete product" }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Past orders keep their own copy.");
  await expect(dialog.getByRole("button", { name: "Keep it" })).toBeFocused();
  const box = (await dialog.boundingBox())!;
  const screen = page.viewportSize()!;
  expect(Math.abs(box.x + box.width / 2 - screen.width / 2)).toBeLessThan(2);
  expect(Math.abs(box.y + box.height / 2 - screen.height / 2)).toBeLessThan(2);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(aside.getByRole("button", { name: "Delete product" })).toBeFocused();

  await aside.getByRole("button", { name: "Delete product" }).click();
  await dialog.getByRole("button", { name: "Yes, delete it" }).click();
  await page.waitForURL("**/admin/products?deleted=1");
  await expect(page.getByRole("region", { name: /^Notifications/ }).getByText("Product deleted")).toBeVisible();

  const gone = await page.request.get("/en/products/grocery/test-sugar-50-kg");
  expect(await gone.text()).toContain(en.notFound.title);
});

test("import: preview shows errors first, then imports a fixed file", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/products/import");
  const file = (name: string, text: string) => {
    const path = join(tmpdir(), `pitl-e2e-${Date.now()}-${name}`);
    writeFileSync(path, text);
    return path;
  };
  const input = visible(page, "input[type=file]");

  await input.setInputFiles(file("bad.csv", "url_name,name_en,category,unit,price_npr\ne2e-chilli,,grocery,kg,abc\n"));
  await expect(page.getByText("Fix these rows")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Import/ })).toBeDisabled();

  await input.setInputFiles(file("good.csv", "url_name,name_en,category,unit,price_npr\ne2e-chilli,Dried Chilli,grocery,kg,450\n"));
  await page.getByRole("button", { name: "Import 1 product" }).click();
  const toasts = page.getByRole("region", { name: /^Notifications/ });
  await expect(toasts.getByText("Imported: 1 new product, 0 products updated.")).toBeVisible();
  await expect(toasts.getByRole("button", { name: "See products" })).toBeVisible();

  // Clean up: the imported product is a draft; delete it so the catalogue is as it was.
  await page.goto("/admin/products?q=e2e-chilli");
  await visible(page, "main a").filter({ hasText: "Dried Chilli" }).first().click();
  await page.waitForURL(/\/admin\/products\/[a-f\d]{24}$/);
  const aside = page.locator("main aside:visible");
  await aside.getByRole("button", { name: "Delete product" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Yes, delete it" }).click();
  await page.waitForURL("**/admin/products?deleted=1");
});
