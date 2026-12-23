import { expect, type Page } from "@playwright/test";

/**
 * A click that lands before React has hydrated the button does nothing (it happens while the dev
 * server is still compiling the page). Click again only if "Added" never appeared, so a click that
 * did register is never repeated and the quantity stays right.
 */
export async function clickUntilAdded(page: Page, add: string, added: string) {
  const button = page.getByRole("button", { name: add }).first();
  await expect(async () => {
    if (!(await page.getByText(added).first().isVisible())) await button.click();
    await expect(page.getByText(added).first()).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
}
