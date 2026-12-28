import { expect, test } from "@playwright/test";
import mongoose from "mongoose";
import en from "../../src/i18n/dictionaries/en.json" with { type: "json" };

/** The contact form stops after five messages an hour from one number; staff can delete an enquiry. */
test("contact form: hourly limit, then the admin deletes an enquiry", async ({ page, browser }) => {
  const send = async (n: number) => {
    await page.locator("input[name=name]").fill(`E2E Limit ${n}`);
    await page.locator("input[name=mobile]").fill("9800000066");
    await page.locator("textarea[name=message]").fill("Test message");
    await page.locator("main button[type=submit]").filter({ hasText: en.contact.submit }).click();
  };
  await page.goto("/en/contact", { waitUntil: "networkidle" });
  for (let n = 1; n <= 5; n++) {
    await send(n);
    await expect(page.getByText(/^INQ-\d{4}-\d{2}-\d{5}$/)).toBeVisible();
    await page.getByRole("button", { name: en.contact.newMessage }).click();
  }
  await send(6);
  await expect(page.getByText(en.contact.tooMany)).toBeVisible();

  // One that arrived 355 days ago is marked; the new ones are not.
  await mongoose.connect(process.env.MONGODB_URI!);
  await mongoose.connection.collection("inquiries").insertOne({
    refNo: "INQ-2025-01-00001", type: "BUYING", name: "E2E Old", mobile: "9800000065", message: "Still waiting", status: "NEW",
    createdAt: new Date(Date.now() - 355 * 24 * 3600 * 1000 + 60_000),
  });
  await mongoose.disconnect();

  const admin = await browser.newPage();
  await admin.goto("/admin/login");
  await admin.locator("input[name=email]").fill(process.env.E2E_ADMIN_EMAIL!);
  await admin.locator("input[name=password]").fill(process.env.E2E_ADMIN_PASSWORD!);
  await admin.locator("main button[type=submit]").click();
  await admin.waitForURL(/\/admin$/);
  await admin.goto("/admin/enquiries");
  await expect(admin.getByText("E2E Limit 6")).toHaveCount(0);
  await expect(admin.getByText("Enquiries are deleted automatically 365 days after they arrive")).toBeVisible();
  await expect(admin.getByText(/^Deletes in/).filter({ visible: true })).toHaveText(["Deletes in 11 days"]);
  await admin.getByRole("link", { name: "E2E Limit 3" }).first().click();
  await admin.getByRole("button", { name: "Delete enquiry" }).click();
  await admin.getByRole("alertdialog", { name: "Delete the enquiry from E2E Limit 3?" }).getByRole("button", { name: "Yes, delete it" }).click();
  await expect(admin.getByRole("region", { name: /^Notifications/ }).getByText("Enquiry deleted")).toBeVisible();
  await expect(admin.getByText("E2E Limit 3").filter({ visible: true })).toHaveCount(0);
  await expect(admin.getByText("E2E Limit 4").filter({ visible: true }).first()).toBeVisible();
});
