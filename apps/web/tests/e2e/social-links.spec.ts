import { expect, test, type Page } from "@playwright/test";
import en from "../../src/i18n/dictionaries/en.json" with { type: "json" };
import ne from "../../src/i18n/dictionaries/ne.json" with { type: "json" };

/*
 * Social media links set in Admin → Settings, on a phone-sized screen, and the icons
 * they put in the footer and on the contact page. The test clears its links at the
 * end, so the other tests see a site with none set.
 */

test.use({ viewport: { width: 360, height: 780 } });

const visible = (page: Page, selector: string) => page.locator(`${selector}:visible`);

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.waitForLoadState("networkidle");
  await visible(page, "input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await visible(page, "input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await visible(page, "button[type=submit]").click();
  await page.waitForURL("**/admin");
}

async function openForm(page: Page) {
  // On phones Settings shows only the part named in the address.
  await page.goto("/admin/settings#social");
  await page.waitForLoadState("networkidle");
  const form = page.locator("form:visible").filter({ has: page.getByRole("button", { name: "Save links" }) });
  await expect(form).toBeVisible();
  return form;
}

const footerIcons = (page: Page, label: string) => page.getByRole("contentinfo").getByRole("list", { name: label });

test("social links: set in the admin, shown on the site, then cleared", async ({ page }) => {
  // None set: no icon row anywhere.
  await page.goto("/en");
  await expect(footerIcons(page, en.footer.followUs)).toHaveCount(0);

  await signIn(page);
  let form = await openForm(page);

  // A link to the wrong platform is refused, with the cursor put on it.
  const facebook = form.getByLabel("Facebook", { exact: true });
  await facebook.fill("https://www.instagram.com/pawantrade");
  await form.getByRole("button", { name: "Save links" }).click();
  await expect(form.getByText("This is not a Facebook link.", { exact: false })).toBeVisible();
  await expect(facebook).toBeFocused();
  await expect(facebook).toHaveAttribute("aria-invalid", "true");

  // Fixing the field and clicking Save straight away saves: the error clears on typing,
  // so the button does not jump away from the pointer.
  await facebook.fill("facebook.com/pawantrade");
  await expect(facebook).not.toHaveAttribute("aria-invalid");
  await form.getByRole("button", { name: "Save links" }).click();
  await expect(form.getByText("Saved.", { exact: false })).toBeVisible();

  // Two usernames added to it.
  await form.getByLabel("Instagram", { exact: true }).fill("@pawan.trade");
  await form.getByLabel("Threads", { exact: true }).fill("pawantrade");
  await form.getByRole("button", { name: "Save links" }).click();
  await expect(form.getByText("Saved.", { exact: false })).toBeVisible();

  // The form shows the links as stored.
  await expect(facebook).toHaveValue("https://facebook.com/pawantrade");
  await expect(form.getByLabel("Instagram", { exact: true })).toHaveValue("https://www.instagram.com/pawan.trade");
  await expect(form.getByLabel("Threads", { exact: true })).toHaveValue("https://www.threads.com/@pawantrade");

  // Footer, in both languages, in platform order, opening in a new tab.
  await page.goto("/en");
  let icons = footerIcons(page, en.footer.followUs).getByRole("link");
  await expect(icons).toHaveCount(3);
  await expect(icons.nth(0)).toHaveAccessibleName("Facebook");
  await expect(icons.nth(0)).toHaveAttribute("href", "https://facebook.com/pawantrade");
  await expect(icons.nth(0)).toHaveAttribute("target", "_blank");
  await expect(icons.nth(0)).toHaveAttribute("rel", "noopener noreferrer");
  await expect(icons.nth(2)).toHaveAccessibleName("Threads");

  await page.goto("/ne");
  await expect(footerIcons(page, ne.footer.followUs).getByRole("link")).toHaveCount(3);

  // Contact page: the same row under the contact details.
  await page.goto("/en/contact");
  icons = page.getByRole("main").getByRole("list", { name: en.footer.followUs }).getByRole("link");
  await expect(icons).toHaveCount(3);
  await expect(icons.nth(1)).toHaveAttribute("href", "https://www.instagram.com/pawan.trade");

  // Clear them all: the icons go away.
  form = await openForm(page);
  for (const name of ["Facebook", "Instagram", "Threads"]) await form.getByLabel(name, { exact: true }).fill("");
  await form.getByRole("button", { name: "Save links" }).click();
  await expect(form.getByText("Saved.", { exact: false })).toBeVisible();

  await page.goto("/en/contact");
  await expect(page.getByRole("list", { name: en.footer.followUs })).toHaveCount(0);
});
