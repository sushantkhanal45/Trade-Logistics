import { expect, test, type Page } from "@playwright/test";
import mongoose from "mongoose";

/*
 * Admin → Settings → Order alerts: the phones and computers that get a notification for each
 * new order. The test runner has push switched off (no keys), so the page says alerts with
 * the admin closed aren't set up, and the test button is off. Devices are written straight to
 * the test database, as only a real push service could add one.
 */

const device = (name: string, ago: number) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/e2e-${name.replace(/\W/g, "-")}`,
  keys: { p256dh: "p256dh-e2e", auth: "auth-e2e" },
  serverKey: "BE2eKeys",
  adminId: new mongoose.Types.ObjectId(),
  device: name,
  createdAt: new Date(Date.now() - ago),
  updatedAt: new Date(Date.now() - ago),
});
const DEVICES = [device("Chrome on Android", 2 * 86_400_000), device("Safari on iPhone", 86_400_000)];

test.beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI!);
  await mongoose.connection.collection("pushdevices").insertMany(DEVICES);
});

test.afterAll(async () => {
  await mongoose.connection.collection("pushdevices").deleteMany({ endpoint: { $in: DEVICES.map((d) => d.endpoint) } });
  await mongoose.disconnect();
});

const visible = (page: Page, selector: string) => page.locator(`${selector}:visible`);

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.waitForLoadState("networkidle");
  await visible(page, "input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await visible(page, "input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await visible(page, "button[type=submit]").click();
  await page.waitForURL("**/admin");
}

test("order alerts: lists the devices and removes one after asking", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/settings#alerts");
  await page.waitForLoadState("networkidle");
  const part = page.locator("#alerts");
  const rows = part.getByRole("listitem");

  await expect(part.getByRole("heading", { name: "Order alerts" })).toBeVisible();
  await expect(part.getByText("Alerts with the admin closed aren't set up yet.")).toBeVisible();
  await expect(part.getByRole("button", { name: "Send a test alert" })).toBeDisabled();
  // This browser's own switch, as on the Orders page.
  await expect(part.getByRole("switch", { name: /Order alerts/ })).toBeVisible();

  // Oldest first, with when each was added.
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Chrome on Android");
  await expect(rows.nth(0)).toContainText(/Added \d+ \w+ \d{4}, \d{2}:\d{2} · No alert yet/);
  await expect(rows.nth(1)).toContainText("Safari on iPhone");

  // Keep it: nothing changes.
  await rows.nth(1).getByRole("button", { name: "Remove" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Remove Safari on iPhone?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Keep it" }).click();
  await expect(dialog).toBeHidden();
  await expect(rows).toHaveCount(2);

  // Remove: gone from the list and the database, with a toast.
  await rows.nth(1).getByRole("button", { name: "Remove" }).click();
  await dialog.getByRole("button", { name: "Remove device" }).click();
  await expect(page.getByRole("region", { name: /^Notifications/ }).getByText("Safari on iPhone removed.")).toBeVisible();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Chrome on Android");
  expect(await mongoose.connection.collection("pushdevices").countDocuments({ device: "Safari on iPhone" })).toBe(0);
});

test("order alerts: on a phone, Settings lists the part and opens it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.goto("/admin/settings");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: /Order alerts/ }).click();
  await expect(page).toHaveURL(/#alerts$/);
  await expect(page.locator("#alerts").getByRole("heading", { name: "Order alerts" })).toBeVisible();
  await expect(page.locator("#payment")).toBeHidden();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
