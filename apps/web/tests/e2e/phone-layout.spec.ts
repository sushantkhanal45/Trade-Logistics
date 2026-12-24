import { expect, test, type Page } from "@playwright/test";
import en from "../../src/i18n/dictionaries/en.json" with { type: "json" };
import ne from "../../src/i18n/dictionaries/ne.json" with { type: "json" };
import { clickUntilAdded } from "./helpers";

/*
 * Fixes from the site review, on a phone-sized screen: the floating WhatsApp button stays off
 * the shop's buttons, the open menu keeps keyboard focus, the cart link's spoken name matches
 * what is on screen, Nepali pages show Nepali units, and every page sends the security headers.
 */

test.use({ viewport: { width: 360, height: 780 } });

const fab = (page: Page) => page.getByRole("complementary", { name: en.whatsapp.title }).getByRole("button", { name: en.whatsapp.open });

test("every response forbids framing and sniffing and trims the referrer", async ({ request }) => {
  for (const path of ["/en", "/admin/login"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["content-security-policy"]).toBe("frame-ancestors 'none'");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  }
});

test("the WhatsApp button fades while an Add to cart button is under it", async ({ page }) => {
  // A short screen, so a card's button lies below the floating button and can be scrolled to it.
  await page.setViewportSize({ width: 360, height: 520 });
  await page.goto("/en/products/grocery");
  await page.waitForLoadState("networkidle");
  await expect(fab(page)).toHaveCSS("opacity", "1");

  // Scroll the first Add to cart button that lines up with it to its height.
  const scrolled = await page.evaluate((label) => {
    const box = () => document.querySelector(`aside[aria-label="${label}"] button[aria-controls]`)!.getBoundingClientRect();
    const f = box();
    const centre = f.top + f.height / 2;
    const target = [...document.querySelectorAll<HTMLElement>("button[data-fab-avoid]")]
      .map((b) => b.getBoundingClientRect())
      .find((t) => t.right > f.left && t.top + t.height / 2 > centre);
    if (!target) return false;
    window.scrollBy(0, target.top + target.height / 2 - centre);
    return true;
  }, en.whatsapp.title);
  expect(scrolled).toBe(true);
  await expect(fab(page)).toHaveCSS("opacity", "0");
  // A tap there reaches the shop's button, not the faded link.
  const under = await page.evaluate((label) => {
    const r = document.querySelector(`aside[aria-label="${label}"] button[aria-controls]`)!.getBoundingClientRect();
    return Boolean(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("[data-fab-avoid]"));
  }, en.whatsapp.title);
  expect(under).toBe(true);

  // Back at the top nothing is under it, and it returns.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(fab(page)).toHaveCSS("opacity", "1");
});

test("the open phone menu keeps the page behind it out of reach", async ({ page }) => {
  await page.goto("/en");
  await page.waitForLoadState("networkidle");
  const menu = page.getByRole("button", { name: en.nav.menu });
  await expect(async () => {
    await menu.click();
    await expect(page.getByRole("button", { name: en.nav.closeMenu })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });

  await expect(page.locator("#main")).toHaveJSProperty("inert", true);
  await expect(page.getByRole("contentinfo")).toHaveJSProperty("inert", true);
  await expect(fab(page)).toBeHidden();

  // Tabbing past the menu's last link never lands on the page behind it.
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest("#main, footer")))).toBe(false);
  }

  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(page.locator("#main")).toHaveJSProperty("inert", false);
  await expect(fab(page)).toBeVisible();
});

test("the cart link's spoken name includes what is on screen", async ({ page }) => {
  await page.goto("/en/products/grocery/basmati-rice-25kg");
  await page.waitForLoadState("networkidle");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: en.nav.cart, exact: true })).toBeVisible();
  await clickUntilAdded(page, en.products.add, en.products.added);
  await expect(header.getByRole("link", { name: `${en.nav.cart} 1 ${en.nav.cartItemOne}`, exact: true })).toBeVisible();
});

test("Nepali pages show the unit in Nepali", async ({ page }) => {
  // The demo product has no Nepali description, so its English text may still say "25 kg bag".
  await page.goto("/ne/products/grocery/basmati-rice-25kg");
  const main = page.getByRole("main");
  await expect(main).toContainText("रु. ३,२००/ २५ केजी बोरा");
  await expect(main).toContainText("१ × २५ केजी बोरा"); // a pack size: "1 × 25 kg bag", not "1 25 kg bag"
  await expect(main).not.toContainText("/ 25 kg bag");

  // Asking for a price from the product page names it with its Nepali unit too.
  await page.goto("/ne/contact?product=basmati-rice-25kg");
  const message = page.getByRole("main").getByRole("textbox", { name: ne.contact.message, exact: true });
  await expect(message).toHaveValue(/\(२५ केजी बोरा\)/);
});
