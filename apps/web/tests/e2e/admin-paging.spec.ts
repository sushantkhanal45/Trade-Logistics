import { devices, expect, test, type Browser, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";

/*
 * Orders, Enquiries and Products show 30 rows a page on a computer and 15 on a phone, where
 * each row is a card. The rows are made for this test (completed orders from the year 2000,
 * draft products, so the public site never shows them) and found with a search, so the other
 * tests' data doesn't change the counts.
 */

const NAME = "E2E Paging";
const ORDERS = 31;
const PRODUCTS = 31;
const ENQUIRIES = 16;
const search = `q=${encodeURIComponent(NAME)}`;

test.beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI!);
  const db = mongoose.connection;
  const placed = new Date("2000-01-15T06:00:00Z");
  await db.collection("orders").insertMany(
    Array.from({ length: ORDERS }, (_, i) => ({
      orderNo: `PITL-E2E-PAGING-${i + 1}`,
      status: "COMPLETED",
      locale: "en",
      customerName: `${NAME} ${i + 1}`,
      mobile: "9800000055",
      country: "NP",
      fulfilment: "PICKUP",
      paymentMethod: "CASH",
      items: [{ productId: null, name: "Basmati rice", unit: "25 kg bag", quantity: 1, unitPricePaisa: 320_000, lineTotalPaisa: 320_000 }],
      subtotalPaisa: 320_000,
      deliveryChargePaisa: 0,
      totalPaisa: 320_000,
      accessTokenHash: randomBytes(32).toString("hex"),
      createdAt: placed,
      updatedAt: placed,
    })),
  );
  const product: Record<string, unknown> = { ...(await db.collection("products").findOne({ slug: "basmati-rice-25kg" }))! };
  delete product._id; // each copy gets its own
  await db.collection("products").insertMany(
    Array.from({ length: PRODUCTS }, (_, i) => ({
      ...product,
      slug: `e2e-paging-${i + 1}`,
      nameEn: `${NAME} ${i + 1}`,
      nameNe: `${NAME} ${i + 1}`,
      status: "DRAFT",
      updatedAt: new Date(),
    })),
  );
  await db.collection("inquiries").insertMany(
    Array.from({ length: ENQUIRIES }, (_, i) => ({
      refNo: `INQ-2000-01-${String(i + 1).padStart(5, "0")}`,
      type: "CONTACT",
      name: `${NAME} ${i + 1}`,
      mobile: "9800000055",
      message: "Paging test",
      status: "NEW",
      createdAt: new Date(),
    })),
  );
});

test.afterAll(async () => {
  const db = mongoose.connection;
  await db.collection("orders").deleteMany({ orderNo: /^PITL-E2E-PAGING-/ });
  await db.collection("products").deleteMany({ slug: /^e2e-paging-/ });
  await db.collection("inquiries").deleteMany({ refNo: /^INQ-2000-01-/ });
  await mongoose.disconnect();
});

async function signedIn(browser: Browser, phone: boolean): Promise<Page> {
  const context = await browser.newContext(phone ? { ...devices["Pixel 7"] } : {});
  const page = await context.newPage();
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(process.env.E2E_ADMIN_EMAIL!);
  await page.getByLabel("Password").fill(process.env.E2E_ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/admin$/);
  return page;
}

const pager = (page: Page) => page.getByRole("navigation", { name: "Pages" });

test("orders: 30 a page on a computer, 15 on a phone", async ({ browser }) => {
  const computer = await signedIn(browser, false);
  await computer.goto(`/admin/orders?view=ALL&${search}`);
  await expect(pager(computer)).toContainText(`Showing 1–30 of ${ORDERS}`);
  await computer.context().close();

  const phone = await signedIn(browser, true);
  await phone.goto(`/admin/orders?view=ALL&${search}`);
  await expect(pager(phone)).toContainText(`Showing 1–15 of ${ORDERS}`);
  await pager(phone).getByRole("link", { name: "Next page" }).click();
  await expect(pager(phone)).toContainText(`Showing 16–30 of ${ORDERS}`);
  await phone.context().close();
});

test("products: 30 a page on a computer, 15 on a phone", async ({ browser }) => {
  const computer = await signedIn(browser, false);
  await computer.goto(`/admin/products?${search}`);
  await expect(pager(computer)).toContainText(`Showing 1–30 of ${PRODUCTS}`);
  await pager(computer).getByRole("link", { name: "Next page" }).click();
  await expect(pager(computer)).toContainText(`Showing 31–31 of ${PRODUCTS}`);
  await computer.context().close();

  const phone = await signedIn(browser, true);
  await phone.goto(`/admin/products?${search}`);
  await expect(pager(phone)).toContainText(`Showing 1–15 of ${PRODUCTS}`);
  await phone.context().close();
});

test("enquiries: 30 a page on a computer, 15 on a phone", async ({ browser }) => {
  const computer = await signedIn(browser, false);
  await computer.goto(`/admin/enquiries?${search}`);
  // All 16 fit on one page, so there is nothing to page through.
  await expect(computer.getByText(`${NAME} ${ENQUIRIES}`, { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(pager(computer)).toHaveCount(0);
  await computer.context().close();

  const phone = await signedIn(browser, true);
  await phone.goto(`/admin/enquiries?${search}`);
  await expect(pager(phone)).toContainText(`Showing 1–15 of ${ENQUIRIES}`);
  await phone.context().close();
});
