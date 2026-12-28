import { expect, test, type Page } from "@playwright/test";

/*
 * Desktop: the admin sidebar shrinks to a rail of icons and opens again, and the choice is
 * kept for the next page load, applied before the page is painted. Phones keep their top bar.
 * Read-only: changes nothing in the database.
 */

const visible = (page: Page, selector: string) => page.locator(`${selector}:visible`);

async function signIn(page: Page) {
  await page.goto("/admin/login", { waitUntil: "networkidle" });
  await visible(page, "input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await visible(page, "input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await visible(page, "main button[type=submit]").click();
  await page.waitForURL("**/admin");
}

const sidebar = (page: Page) => page.getByRole("complementary", { name: "Admin menu" });
const sidebarWidth = async (page: Page) => (await sidebar(page).boundingBox())?.width;

test("desktop: the sidebar collapses to icons, opens again, and remembers the choice", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page);
  const menu = sidebar(page);
  expect(await sidebarWidth(page)).toBe(240);

  await menu.getByRole("button", { name: "Collapse menu" }).click();
  await expect(menu.getByRole("button", { name: "Expand menu" })).toBeVisible();
  await expect.poll(() => sidebarWidth(page)).toBe(72);

  // Each section keeps its name for screen readers, and shows it beside the icon on hover.
  const orders = menu.getByRole("link", { name: "Orders" });
  const tooltip = orders.locator("span[aria-hidden]", { hasText: "Orders" });
  await expect(orders).toBeVisible();
  expect((await orders.boundingBox())?.width).toBeLessThanOrEqual(48);
  await expect(tooltip).toBeHidden();
  await orders.hover();
  await expect(tooltip).toBeVisible();
  // No room for the search box: a link to the search page instead.
  await expect(menu.getByRole("link", { name: "Search" })).toHaveAttribute("href", "/admin/search");
  await expect(menu.getByRole("button", { name: "Sign out" })).toBeVisible();

  // Kept on the next page load, and set while the HTML is read, before the first paint.
  await page.reload({ waitUntil: "domcontentloaded" });
  expect(await page.evaluate(() => document.documentElement.dataset.sidebar)).toBe("collapsed");
  await expect(menu.getByRole("button", { name: "Expand menu" })).toBeVisible();
  expect(await sidebarWidth(page)).toBe(72);

  await menu.getByRole("button", { name: "Expand menu" }).click();
  await expect.poll(() => sidebarWidth(page)).toBe(240);
  await expect(orders.locator("span:not([aria-hidden])", { hasText: "Orders" })).toBeVisible();
  await page.reload();
  await expect(menu.getByRole("button", { name: "Collapse menu" })).toBeVisible();
  expect(await sidebarWidth(page)).toBe(240);
});

test("phones keep the top bar, even with the desktop sidebar collapsed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.evaluate(() => localStorage.setItem("pitl-admin-sidebar", "collapsed"));
  await page.reload();

  const menu = sidebar(page);
  await expect(menu.getByRole("button", { name: /^(Collapse|Expand) menu$/ })).toHaveCount(0);
  // Section names stay under their icons.
  const orders = menu.getByRole("link", { name: "Orders" });
  await expect(orders.locator("span:not([aria-hidden])", { hasText: "Orders" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Search" }).first()).toBeVisible();
});
