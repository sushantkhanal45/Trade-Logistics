import { expect, test, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";

/*
 * FR-16 / FR-19: staff narrow the order list by country, date placed (Nepal days) and
 * payment method; the filters survive tab changes and a search, and clear in one click.
 *
 * Orders are written straight to the test database so their dates can be set; they are
 * in March 2025, well away from the orders the other tests place today.
 */

const order = (name: string, country: string, createdAt: string, paymentMethod = "QR") => ({
  orderNo: `PITL-E2E-${randomBytes(4).toString("hex")}`,
  status: "COMPLETED",
  locale: "en",
  customerName: name,
  mobile: "9800000077",
  country,
  fulfilment: "DELIVERY",
  paymentMethod,
  items: [{ productId: null, name: "Basmati rice", unit: "25 kg bag", quantity: 1, unitPricePaisa: 320_000, lineTotalPaisa: 320_000 }],
  subtotalPaisa: 320_000,
  deliveryChargePaisa: 0,
  totalPaisa: 320_000,
  accessTokenHash: randomBytes(32).toString("hex"),
  createdAt: new Date(createdAt),
  updatedAt: new Date(createdAt),
});

// Nepal is UTC+5:45, so 18:15 UTC is midnight there.
const ORDERS = [
  order("Filter Nepal Early March", "NP", "2025-03-02T06:00:00Z"),
  order("Filter India Mid March", "IN", "2025-03-15T06:00:00Z"),
  order("Filter Nepal Cash", "NP", "2025-03-20T06:00:00Z", "CASH"),
  order("Filter Last Minute March", "NP", "2025-03-31T18:00:00Z"), // 31 Mar, 23:45 in Nepal
  order("Filter Just After March", "NP", "2025-03-31T18:20:00Z"), // 1 Apr, 00:05 in Nepal
];
const names = ORDERS.map((o) => o.customerName);

test.beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI!);
  await mongoose.connection.collection("orders").insertMany(ORDERS);
});

test.afterAll(async () => {
  await mongoose.connection.collection("orders").deleteMany({ customerName: { $in: names } });
  await mongoose.disconnect();
});

/** The filter orders shown in the (desktop) table, in page order. */
async function listed(page: Page): Promise<string[]> {
  const rows = await page.locator("table tbody a").allTextContents();
  return rows.filter((n) => names.includes(n));
}

/** Retries until the table shows these orders: the URL changes before the new rows arrive. */
const expectListed = (page: Page, expected: unknown) =>
  expect.poll(() => listed(page)).toEqual(expected);

test("filter orders by date, country and payment method", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  // The form streams in behind a placeholder copy; wait for the page to settle first.
  await page.goto("/admin/login", { waitUntil: "networkidle" });
  const visible = (sel: string) => page.locator(sel).filter({ visible: true });
  await visible("input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await visible("input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await visible("main button[type=submit]").click();
  await page.waitForURL(/\/admin$/);

  // All of March in Nepal time: the 23:45 order is in, the 00:05 one on 1 April is not.
  await page.goto("/admin/orders?view=ALL");
  await page.locator("input[name=from]").fill("2025-03-01");
  await page.locator("input[name=to]").fill("2025-03-31");
  await page.getByRole("button", { name: "Apply" }).click();
  await page.waitForURL(/from=2025-03-01/);
  await expectListed(page, ["Filter Last Minute March", "Filter Nepal Cash", "Filter India Mid March", "Filter Nepal Early March"]);
  await expect(page.getByText("4 orders: placed 1 Mar 2025 to 31 Mar 2025")).toBeVisible();
  // Tab counts follow the filters, so "All" counts only these four.
  await expect(page.getByRole("link", { name: /^All\s*4$/ })).toBeVisible();

  // Country: India is offered because it has orders.
  // The dropdowns apply as soon as an option is picked; no Apply click.
  await page.locator("select[name=country]").selectOption("IN");
  await page.waitForURL(/country=IN/);
  await expectListed(page, ["Filter India Mid March"]);

  await page.locator("select[name=country]").selectOption("ABROAD");
  await page.waitForURL(/country=ABROAD/);
  await expectListed(page, ["Filter India Mid March"]);

  // Payment method, within Nepal.
  await page.locator("select[name=country]").selectOption("NP");
  await page.waitForURL(/country=NP/);
  await page.locator("select[name=method]").selectOption("CASH");
  await page.waitForURL(/country=NP.*method=CASH|method=CASH.*country=NP/);
  await expectListed(page, ["Filter Nepal Cash"]);
  await expect(page.getByText("1 order: Nepal · placed 1 Mar 2025 to 31 Mar 2025 · paid in cash")).toBeVisible();

  // Changing tab keeps the filters.
  await page.getByRole("link", { name: /^Closed/ }).click();
  await page.waitForURL(/view=CLOSED.*method=CASH|method=CASH.*view=CLOSED/);
  await expectListed(page, ["Filter Nepal Cash"]);

  // A single day, and a search on top of the filters.
  await page.locator("select[name=method]").selectOption("");
  await page.waitForURL((u) => !u.searchParams.has("method"));
  await page.locator("input[name=from]").fill("2025-04-01");
  await page.locator("input[name=to]").fill("2025-04-01");
  await page.getByRole("button", { name: "Apply" }).click();
  await page.waitForURL(/from=2025-04-01/);
  await expectListed(page, ["Filter Just After March"]);
  // Scoped to the page: the sidebar has the admin-wide search box too.
  await page.getByRole("main").locator("input[name=q]").fill("Nobody By This Name");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("No orders match this search.")).toBeVisible();

  // Clearing the search keeps the filters; clearing the filters keeps the tab.
  await page.getByRole("link", { name: "Clear search" }).click();
  await page.waitForURL((u) => !u.searchParams.has("q") && u.searchParams.get("from") === "2025-04-01");
  await expectListed(page, ["Filter Just After March"]);
  await page.getByRole("link", { name: "Clear filters" }).click();
  await page.waitForURL((u) => !u.search.includes("from=") && u.search.includes("view=CLOSED"));
  await expectListed(page, expect.arrayContaining(names));
});
