import { expect, test } from "@playwright/test";
import en from "../../src/i18n/dictionaries/en.json" with { type: "json" };
import { clickUntilAdded } from "./helpers";

/** Toasts on the site: adding offers the cart, and removing or clearing can be undone. */
test("cart toasts: view cart, undo a removal, undo clearing", async ({ page }) => {
  await page.goto("/en/products/grocery/basmati-rice-25kg");
  await clickUntilAdded(page, en.products.add, en.products.added);
  const toasts = page.getByRole("region", { name: new RegExp(`^${en.toasts.label}`) });
  await toasts.getByRole("button", { name: en.products.viewCart }).first().click();
  await page.waitForURL("**/en/cart");

  const remove = page.getByRole("button", { name: new RegExp(`^${en.cart.remove}: `) });
  await expect(remove).toHaveCount(1);
  await remove.click();
  await expect(page.getByText(en.cart.empty)).toBeVisible();
  await toasts.getByRole("button", { name: en.cart.undo }).first().click();
  await expect(remove).toHaveCount(1);

  await page.getByRole("button", { name: en.cart.clearAll }).click();
  await expect(toasts.getByText(en.cart.clearedToast)).toBeVisible();
  await expect(page.getByText(en.cart.empty)).toBeVisible();
  await toasts.getByRole("button", { name: en.cart.undo }).first().click();
  await expect(remove).toHaveCount(1);
});
