import { expect, test, type Page } from "@playwright/test";
import { createHash, randomBytes, randomInt } from "node:crypto";
import mongoose from "mongoose";
import en from "../../src/i18n/dictionaries/en.json" with { type: "json" };

/*
 * PRD FR-10 with email off: while the admin is open, staff see how many orders need action
 * (the Orders badge and the tab title) and, once they switch alerts on, get a browser
 * notification for each new website order and each payment a buyer reports.
 */

const ACTION = ["AWAITING_CONFIRMATION", "PAYMENT_SUBMITTED"];
/** The Orders link as a screen reader names it. */
const ordersName = (n: number) => `Orders (${n === 1 ? "1 needs" : `${n} need`} action)`;

function newOrder(name: string, over: Record<string, unknown> = {}) {
  const token = randomBytes(24).toString("base64url");
  const doc = {
    // Real order numbers count up from 00001; 8xxxx keeps these clear of them and other tests.
    orderNo: `PITL-2026-12-8${String(randomInt(10_000)).padStart(4, "0")}`,
    source: "WEBSITE",
    status: "PENDING_PAYMENT",
    locale: "en",
    customerName: name,
    mobile: "9800000088",
    country: "NP",
    fulfilment: "PICKUP",
    paymentMethod: "QR",
    items: [{ _id: new mongoose.Types.ObjectId(), productId: null, name: "Basmati rice", unit: "25 kg bag", quantity: 1, unitPricePaisa: 320_000, lineTotalPaisa: 320_000 }],
    subtotalPaisa: 320_000,
    deliveryChargePaisa: 0,
    deliveryConfirmed: true,
    totalPaisa: 320_000,
    accessTokenHash: createHash("sha256").update(token).digest("hex"),
    expiresAt: new Date(Date.now() + 24 * 3_600_000),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  };
  return { doc, url: `/en/order/${doc.orderNo}?t=${token}` };
}

const orders = () => mongoose.connection.collection("orders");
const insert = async (...list: { doc: Record<string, unknown> }[]) => {
  await orders().insertMany(list.map((o) => o.doc));
};

test.beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI!);
});

test.afterAll(async () => {
  await mongoose.disconnect();
});

type Shown = { title: string; body?: string; tag?: string; href?: string };
const shown = (page: Page) => page.evaluate(() => (window as unknown as { __notices: Shown[] }).__notices);

/** Moves within the admin without a reload, which is what makes it check straight away. */
async function go(page: Page, section: "Dashboard" | "Orders") {
  const checked = page.waitForResponse((r) => r.url().includes("/admin/api/alerts") && r.ok());
  await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: new RegExp(`^${section}`) }).click();
  await checked;
}

test("counts orders to act on and notifies staff of new orders and payments", async ({ browser }) => {
  const context = await browser.newContext();
  await context.grantPermissions(["notifications"]);
  // Record notifications instead of showing them; the page and the service worker paths both land here.
  await context.addInitScript(() => {
    const list: { title: string; body?: string; tag?: string; href?: string }[] = [];
    (window as unknown as { __notices: typeof list }).__notices = list;
    const record = (title: string, o: NotificationOptions = {}) =>
      list.push({ title, body: o.body, tag: o.tag, href: (o.data as { href?: string } | undefined)?.href });
    const Real = window.Notification;
    function Fake(title: string, options?: NotificationOptions) {
      record(title, options);
      return { close() {} };
    }
    Object.defineProperty(Fake, "permission", { get: () => Real.permission });
    (Fake as unknown as { requestPermission: () => Promise<NotificationPermission> }).requestPermission = () =>
      Real.requestPermission();
    (window as unknown as { Notification: unknown }).Notification = Fake;
    ServiceWorkerRegistration.prototype.showNotification = async function (title: string, options?: NotificationOptions) {
      record(title, options);
    };
  });

  const admin = await context.newPage();
  await admin.goto("/admin/login");
  await admin.locator("input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await admin.locator("input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  const firstCheck = admin.waitForResponse((r) => r.url().includes("/admin/api/alerts") && r.ok());
  await admin.locator("main button[type=submit]").click();
  await admin.waitForURL(/\/admin$/);
  await firstCheck;

  const before = await orders().countDocuments({ status: { $in: ACTION } });
  const ordersLink = admin.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: /^Orders/ });
  if (before > 0) await expect(ordersLink).toHaveAccessibleName(ordersName(before));

  // The switch is on the Orders page. Off until staff switch it on; the browser already
  // allows notifications here.
  await go(admin, "Orders");
  const toggle = admin.getByRole("switch", { name: "Order alerts" });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect.poll(async () => (await shown(admin)).map((n) => n.title)).toEqual(["Order alerts are on"]);

  // A Nepal order waiting for payment, an Indian order whose total needs confirming, and a
  // WhatsApp order staff typed in themselves (not news to them).
  const nepal = newOrder("Alert Buyer Nepal");
  const india = newOrder("Alert Buyer India", { country: "IN", status: "AWAITING_CONFIRMATION", fulfilment: "DELIVERY", address: "12 MG Road", city: "Gorakhpur", region: "Uttar Pradesh", postalCode: "273001", deliveryConfirmed: false });
  const typedIn = newOrder("Alert Buyer WhatsApp", { source: "WHATSAPP" });
  await insert(nepal, india, typedIn);

  await go(admin, "Dashboard");
  await expect.poll(async () => (await shown(admin)).length).toBe(3);
  const placed = (await shown(admin)).slice(1);
  expect(placed.map((n) => n.title).sort()).toEqual([`New order ${india.doc.orderNo}`, `New order ${nepal.doc.orderNo}`].sort());
  const indiaNotice = placed.find((n) => n.title.includes(india.doc.orderNo))!;
  expect(indiaNotice.body?.replace(/\s/g, " ")).toBe("Alert Buyer India · India · NPR 3,200 · Total to confirm");
  expect(indiaNotice.href).toMatch(/^\/admin\/orders\/[a-f0-9]{24}$/);
  await expect(ordersLink).toHaveAccessibleName(ordersName(before + 1));
  await expect(admin).toHaveTitle(new RegExp(`^\\(${before + 1}\\) .* \\| Admin`));

  // The buyer reports their payment from their order page.
  const buyer = await browser.newPage();
  await buyer.goto(nepal.url);
  // On a freshly started test server this page may still be compiling, and a form sent
  // before it is ready is refused ("Invalid Server Actions request"): wait for it to settle.
  await buyer.waitForLoadState("networkidle");
  await buyer.getByLabel(en.order.refLabel).fill("E2E-ALERT-TXN");
  await buyer.getByRole("button", { name: en.order.refSubmit }).click();
  await expect(buyer.getByText(en.order.status.PAYMENT_SUBMITTED).first()).toBeVisible();
  await buyer.close();

  await go(admin, "Orders");
  await expect.poll(async () => (await shown(admin)).length).toBe(4);
  const paid = (await shown(admin))[3];
  expect(paid.title).toBe(`Payment to verify: ${nepal.doc.orderNo}`);
  expect(paid.body?.replace(/\s/g, " ")).toBe("Alert Buyer Nepal · NPR 3,200 · Transaction ID E2E-ALERT-TXN");
  await expect(ordersLink).toHaveAccessibleName(ordersName(before + 2));
  await expect(admin).toHaveTitle(new RegExp(`^\\(${before + 2}\\) `));

  // Switched off: the count stays, the notifications stop.
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await insert(newOrder("Alert Buyer Quiet"));
  await go(admin, "Dashboard");
  expect(await shown(admin)).toHaveLength(4);

  // Back on after a backlog: one summary instead of a pile of notifications.
  await go(admin, "Orders");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await insert(...["A", "B", "C", "D"].map((x) => newOrder(`Alert Buyer Backlog ${x}`)));
  await go(admin, "Dashboard");
  await expect.poll(async () => (await shown(admin)).map((n) => n.title).at(-1)).toBe("4 new orders");
  expect((await shown(admin)).at(-1)!.href).toBe("/admin/orders?view=ALL");

  await context.close();
});
