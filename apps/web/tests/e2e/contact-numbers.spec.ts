import { expect, test, type Locator, type Page } from "@playwright/test";
import en from "../../src/i18n/dictionaries/en.json" with { type: "json" };
import ne from "../../src/i18n/dictionaries/ne.json" with { type: "json" };

/*
 * Phone and WhatsApp numbers set in Admin → Settings, on a phone-sized screen, and
 * where the public site uses them. The test removes its numbers at the end, so the
 * other tests see a site with no number set, as on a fresh install.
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

/**
 * The WhatsApp choice in the floating chat button's menu, or null while no WhatsApp number
 * is set (the menu then offers only the contact form). The closed menu is inert, so it is
 * read from the page rather than by role.
 */
async function chatWhatsAppHref(page: Page, path: string) {
  await page.goto(path);
  const t = (path.startsWith("/ne") ? ne : en).whatsapp;
  const menu = page.locator(`aside[aria-label="${t.title}"] ul`);
  await expect(menu.locator("a").last()).toHaveAttribute("href", `${path.slice(0, 3)}/contact`);
  const whatsapp = menu.locator("a", { hasText: t.chat });
  return (await whatsapp.count()) ? whatsapp.getAttribute("href") : null;
}

/** On phones Settings shows only the part named in the address; reload it if it is open already. */
async function openSettings(page: Page) {
  if (page.url().endsWith("/admin/settings#numbers")) await page.reload();
  else await page.goto("/admin/settings#numbers");
  await page.waitForLoadState("networkidle");
  const form = page.locator("form:visible").filter({ has: page.getByRole("button", { name: "Save numbers" }) });
  await expect(form).toBeVisible();
  return form;
}

/** Remove asks first; the row goes only once "Remove this number?" is confirmed. */
async function removeNumber(page: Page, form: Locator, n: number) {
  await form.getByRole("button", { name: `Remove number ${n}` }).click();
  const ask = page.getByRole("alertdialog", { name: "Remove this number?" });
  await ask.getByRole("button", { name: "Remove number", exact: true }).click();
  await expect(ask).toBeHidden();
}

test("numbers: set in the admin, used across the site, then removed", async ({ page }) => {
  // No number yet: the chat button offers only the contact form.
  expect(await chatWhatsAppHref(page, "/en")).toBeNull();

  await signIn(page);
  let form = await openSettings(page);
  await expect(form.getByText("No numbers yet")).toBeVisible();

  // A number without a country code is refused, with the cursor put on it.
  await form.getByRole("button", { name: "Add number" }).click();
  const numbers = form.getByLabel("Phone number");
  await numbers.first().fill("9812345678");
  await form.getByRole("button", { name: "Save numbers" }).click();
  await expect(form.getByText("Write it with the country code, e.g. +977 98XXXXXXXX.")).toBeVisible();
  await expect(numbers.first()).toBeFocused();
  await expect(numbers.first()).toHaveAttribute("aria-invalid", "true");

  // Office number (calls and WhatsApp) and an India number made main.
  await numbers.first().fill("+977 981-1111111");
  await form.getByRole("button", { name: "Add number" }).click();
  await numbers.nth(1).fill("+91 98765 43210");
  await form.getByLabel("Label (optional)", { exact: true }).nth(1).fill("India orders");
  await form.getByLabel("Label in Nepali (optional)", { exact: true }).nth(1).fill("भारतका अर्डर");
  await form.getByLabel("Main number").nth(1).check();

  // The main number must have WhatsApp: every order message goes to it.
  await form.getByLabel("WhatsApp", { exact: true }).nth(1).uncheck();
  await form.getByRole("button", { name: "Save numbers" }).click();
  await expect(form.getByText("The main number must have WhatsApp")).toBeVisible();
  await form.getByLabel("WhatsApp", { exact: true }).nth(1).check();
  await form.getByLabel("Takes calls").nth(1).uncheck();

  // The same number twice, written another way, is refused.
  await form.getByRole("button", { name: "Add number" }).click();
  await numbers.nth(2).fill("00977 9811111111");
  await form.getByRole("button", { name: "Save numbers" }).click();
  await expect(form.getByText("This number is already in the list.")).toBeVisible();

  // Three is the most; "Keep it" leaves the row where it was.
  await expect(form.getByRole("button", { name: "Add number" })).toHaveCount(0);
  await form.getByRole("button", { name: "Remove number 3" }).click();
  await page.getByRole("alertdialog", { name: "Remove this number?" }).getByRole("button", { name: "Keep it" }).click();
  await expect(numbers).toHaveCount(3);
  await removeNumber(page, form, 3);
  await expect(numbers).toHaveCount(2);

  await form.getByRole("button", { name: "Save numbers" }).click();
  await expect(form.getByText("Saved. The site uses the new numbers now.")).toBeVisible();

  // Stored in order, main first, in the usual written form.
  form = await openSettings(page);
  const saved = form.getByLabel("Phone number");
  await expect(saved).toHaveCount(2);
  await expect(saved.nth(0)).toHaveValue("+91 9876543210");
  await expect(saved.nth(1)).toHaveValue("+977 9811111111");
  await expect(form.locator("fieldset").first().locator("legend")).toContainText("Main");

  // The floating button chats with the main number in both languages.
  expect(await chatWhatsAppHref(page, "/en")).toMatch(/^https:\/\/wa\.me\/919876543210\?text=Hello/);
  expect(await chatWhatsAppHref(page, "/ne")).toMatch(/^https:\/\/wa\.me\/919876543210\?text=/);

  // Contact page: both numbers with their labels; calls go to the one that takes them.
  await page.goto("/en/contact");
  const details = page.locator("section", { has: page.getByRole("heading", { name: en.contact.detailsTitle }) });
  await expect(details).toContainText("India orders");
  await expect(details).toContainText("+91 9876543210");
  await expect(details).toContainText("+977 9811111111");
  await expect(details.getByRole("link", { name: "+977 9811111111" })).toHaveAttribute("href", "tel:+9779811111111");
  await expect(details.getByRole("link", { name: "+91 9876543210" })).toHaveCount(0); // no calls on this one
  await expect(details.getByRole("link", { name: en.contact.callCta })).toHaveAttribute("href", "tel:+9779811111111");
  await expect(details.locator('a[href^="https://wa.me/919876543210"]').first()).toBeVisible();
  await expect(details.locator('a[href^="https://wa.me/9779811111111"]')).toBeVisible();
  // Each number's WhatsApp link is easy to tap on a phone.
  await expect(details.locator('li a[href^="https://wa.me/"]')).toHaveCount(2);
  for (const link of await details.locator('li a[href^="https://wa.me/"]').all()) {
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }

  await page.goto("/ne/contact");
  await expect(page.locator("dl")).toContainText("भारतका अर्डर");

  // Removing every number takes the site back to the contact-page fallback at once.
  form = await openSettings(page);
  await removeNumber(page, form, 2);
  await removeNumber(page, form, 1);
  await form.getByRole("button", { name: "Save numbers" }).click();
  await expect(form.getByText("Saved. The site uses the new numbers now.")).toBeVisible();
  expect(await chatWhatsAppHref(page, "/en")).toBeNull();
});
