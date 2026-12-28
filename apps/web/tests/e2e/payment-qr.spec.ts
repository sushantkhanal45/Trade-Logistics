import { expect, test, type Page } from "@playwright/test";

/*
 * Admin → Settings → Payment QR: every save asks for the admin password again, in a
 * dialog. The test removes its QR and account details at the end, so the other tests
 * see a site with no QR, as on a fresh install. Its one wrong password is cleared by
 * the right one that follows, so later sign-ins aren't counted towards a lockout.
 */

// A 1×1 PNG, so the preview loads like a real QR would.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

const visible = (page: Page, selector: string) => page.locator(`${selector}:visible`);

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.waitForLoadState("networkidle");
  await visible(page, "input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await visible(page, "input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await visible(page, "button[type=submit]").click();
  await page.waitForURL("**/admin");
}

/** Reloads when the part is open already: going to the same address with a # doesn't. */
async function openPayment(page: Page) {
  if (page.url().endsWith("/admin/settings#payment")) await page.reload();
  else await page.goto("/admin/settings#payment");
  await page.waitForLoadState("networkidle");
  // The password dialog has a form of its own; this is the one with the QR and details.
  const form = page.locator("#payment form").filter({ has: page.getByRole("button", { name: "Save", exact: true }) });
  await expect(form).toBeVisible();
  return form;
}

test("payment QR: saving asks for the password again", async ({ page }) => {
  await signIn(page);
  const form = await openPayment(page);
  const dialog = page.getByRole("alertdialog", { name: "Enter your password to save" });
  const password = dialog.getByLabel("Your admin password");
  const toasts = page.getByRole("region", { name: /^Notifications/ });

  await form.getByLabel("QR image").setInputFiles({ name: "qr.png", mimeType: "image/png", buffer: PNG });
  await form.getByLabel("Bank or wallet").fill("E2E Bank");
  await expect(form.getByText("You'll be asked for your admin password.")).toBeVisible();

  // Save opens the dialog with the password field ready to type in.
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(password).toBeFocused();

  // Nothing typed: asked here, without a trip to the server.
  await dialog.getByRole("button", { name: "Save payment details" }).click();
  await expect(dialog.getByText("Enter your password to save.")).toBeVisible();

  // A wrong password keeps the dialog open, empties the field and says so by it.
  await password.fill("not-the-password");
  await password.press("Enter");
  await expect(dialog.getByText("That password isn't right.")).toBeVisible();
  await expect(password).toHaveValue("");
  await expect(password).toBeFocused();
  await expect(password).toHaveAttribute("aria-invalid", "true");

  // The right one saves: the dialog closes and the stored QR shows.
  await password.fill(process.env.E2E_ADMIN_PASSWORD!);
  await password.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(toasts.getByText("Payment details saved")).toBeVisible();
  await expect(form.getByRole("img", { name: "Current payment QR" })).toBeVisible();

  // Cancel changes nothing.
  await form.getByLabel(/Remove the QR/).check();
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await openPayment(page);
  await expect(form.getByRole("img", { name: "Current payment QR" })).toBeVisible();
  await expect(form.getByLabel("Bank or wallet")).toHaveValue("E2E Bank");

  // Removing the QR needs the password too. Clear the details as well for the other tests.
  await form.getByLabel(/Remove the QR/).check();
  await form.getByLabel("Bank or wallet").fill("");
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await password.fill(process.env.E2E_ADMIN_PASSWORD!);
  await dialog.getByRole("button", { name: "Save payment details" }).click();
  await expect(dialog).toBeHidden();
  await expect(form.getByText("No QR uploaded")).toBeVisible();
});
