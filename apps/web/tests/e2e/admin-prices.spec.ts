import { expect, test, type Locator, type Page } from "@playwright/test";
import mongoose from "mongoose";

/*
 * PRD FR-09 bulk edit: the quick price table changes prices, minimum orders and stock for
 * several products in one save, keeps the price history, warns before unsaved changes are
 * lost, and never overwrites a change someone else made meanwhile.
 * Uses demo products no other browser test relies on, and puts them back afterwards.
 */

const SLUGS = ["angle-grinder", "school-notebook", "cotton-shirting", "copper-wire-2-5mm"];
const MACHINERY = "Machinery, Tools & Parts";
type Saved = { slug: string; estimatedPricePaisa: number | null; minOrderQty?: number | null; inStock: boolean };
let original: Saved[] = [];

const products = () => mongoose.connection.collection("products");
const product = (slug: string) => products().findOne({ slug });

test.beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI!);
  original = (await products()
    .find({ slug: { $in: SLUGS } }, { projection: { slug: 1, estimatedPricePaisa: 1, minOrderQty: 1, inStock: 1 } })
    .toArray()) as unknown as Saved[];
  expect(original).toHaveLength(SLUGS.length);
});

test.afterAll(async () => {
  for (const p of original) {
    await products().updateOne(
      { slug: p.slug },
      { $set: { estimatedPricePaisa: p.estimatedPricePaisa, minOrderQty: p.minOrderQty ?? null, inStock: p.inStock } },
    );
  }
  await mongoose.disconnect();
});

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.locator("input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await page.locator("input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await page.locator("main button[type=submit]").click();
  await page.waitForURL(/\/admin$/);
}

const price = (page: Page, name: string) => page.getByLabel(`Price (NPR) for ${name}`);
const minOrder = (page: Page, name: string) => page.getByLabel(`Min. order for ${name}`);
const stock = (page: Page, name: string) => page.getByLabel(`In stock: ${name}`);
/** The save result, as announced (it is also shown in the save bar). */
const announced = (page: Page, text: string | RegExp) => page.getByRole("status").filter({ hasText: text });
const saveButton = (page: Page) => page.getByRole("button", { name: /^Save \d+ changes?$/ });

/** Typing lands only once React has hydrated the page (the dev server may still be compiling it). */
async function retype(field: Locator, value: string) {
  await expect(async () => {
    await field.fill(value);
    await expect(field).toHaveValue(value, { timeout: 1_000 });
  }).toPass({ timeout: 30_000 });
}

test("several products changed in one save, with history and a guard against overwriting", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/products");
  await page.getByRole("navigation", { name: "Catalogue" }).getByRole("link", { name: "Prices" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Prices" })).toBeVisible();

  // Category headings group the table in the shop's order.
  await expect(page.getByRole("table").getByText(MACHINERY, { exact: true })).toBeVisible();

  await retype(price(page, "Angle Grinder 100 mm"), "45000");
  await expect(page.getByText("Check: over double")).toBeVisible();
  await retype(price(page, "Angle Grinder 100 mm"), "4,750");
  await expect(page.getByText("was NPR 4,500", { exact: false })).toBeVisible();
  await retype(minOrder(page, "School Notebook (200 pages)"), "5");
  await stock(page, "Cotton Shirting Fabric").uncheck();
  await expect(page.getByText("3 products changed, not saved yet.")).toBeVisible();

  // A mistake stops the save and takes staff to it.
  await retype(price(page, "Copper Wire 2.5 mm²"), "42OO");
  await saveButton(page).click();
  await expect(announced(page, "Fix the entry marked in red, then save.")).toHaveCount(1);
  await expect(price(page, "Copper Wire 2.5 mm²")).toBeFocused();
  await expect(price(page, "Copper Wire 2.5 mm²")).toHaveAttribute("aria-invalid", "true");
  await page.getByRole("button", { name: "Undo changes to Copper Wire 2.5 mm²" }).click();
  await expect(price(page, "Copper Wire 2.5 mm²")).toHaveValue("4200");

  // Leaving with unsaved changes asks first, in a dialog; staying keeps them.
  await page.getByRole("navigation", { name: "Catalogue" }).getByRole("link", { name: "Products" }).click();
  const leave = page.getByRole("alertdialog", { name: "Leave without saving?" });
  await expect(leave).toContainText("Your changes to 3 products");
  await leave.getByRole("button", { name: "Stay" }).click();
  await expect(leave).toBeHidden();
  await expect(page).toHaveURL(/\/admin\/products\/prices/);
  await expect(price(page, "Angle Grinder 100 mm")).toHaveValue("4,750");

  await saveButton(page).click();
  await expect(page.getByRole("region", { name: /^Notifications/ }).getByText("Saved 3 products. The website shows the new prices.")).toBeVisible();
  await expect(price(page, "Angle Grinder 100 mm")).toHaveValue("4750");
  await expect(page.getByText(/products? changed, not saved yet/)).toHaveCount(0);

  expect(await product("angle-grinder")).toMatchObject({ estimatedPricePaisa: 475_000 });
  expect(await product("school-notebook")).toMatchObject({ minOrderQty: 5 });
  expect(await product("cotton-shirting")).toMatchObject({ inStock: false, minOrderQty: 20 });
  const grinder = await product("angle-grinder");
  const history = await mongoose.connection
    .collection("pricechanges")
    .find({ productId: grinder!._id })
    .sort({ changedAt: -1 })
    .limit(1)
    .toArray();
  expect(history[0]).toMatchObject({ oldPricePaisa: 450_000, newPricePaisa: 475_000 });

  // The shop shows the new price straight away.
  await page.goto("/en/products/machinery/angle-grinder");
  await expect(page.getByText(/NPR\s4,750/).first()).toBeVisible();

  // Someone else changes a price while this table is open: that row is not overwritten.
  await page.goto("/admin/products/prices?q=copper");
  await expect(price(page, "Copper Wire 2.5 mm²")).toHaveValue("4200");
  await products().updateOne({ slug: "copper-wire-2-5mm" }, { $set: { estimatedPricePaisa: 430_000 } });
  await retype(price(page, "Copper Wire 2.5 mm²"), "4400");
  await saveButton(page).click();
  await expect(announced(page, /Not saved, changed by someone else while you were editing: Copper Wire 2\.5 mm²/)).toHaveCount(1);
  await expect(price(page, "Copper Wire 2.5 mm²")).toHaveValue("4300");
  expect(await product("copper-wire-2-5mm")).toMatchObject({ estimatedPricePaisa: 430_000 });

  // Discard asks first too; keeping goes on editing, discarding puts the saved values back.
  await retype(price(page, "Copper Wire 2.5 mm²"), "4500");
  await page.getByRole("button", { name: "Discard" }).click();
  const discard = page.getByRole("alertdialog", { name: "Discard your changes to 1 product?" });
  await discard.getByRole("button", { name: "Keep editing" }).click();
  await expect(price(page, "Copper Wire 2.5 mm²")).toHaveValue("4500");
  await page.getByRole("button", { name: "Discard" }).click();
  await discard.getByRole("button", { name: "Discard" }).click();
  await expect(price(page, "Copper Wire 2.5 mm²")).toHaveValue("4300");
  await expect(saveButton(page)).toHaveCount(0);
});
