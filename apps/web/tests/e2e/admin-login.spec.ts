import { expect, test } from "@playwright/test";

/*
 * The sign-in page. It is served with one form, so nothing typed into it is lost when the
 * page finishes loading (a placeholder form swapped for the real one would throw the typing
 * away). It returns the visitor to the admin page they asked for, and sends someone who is
 * already signed in on to the dashboard.
 */

test("sign-in form is served once and returns the visitor to the page they asked for", async ({ page }) => {
  // The page as the server sends it, before any script runs.
  const html = await (await page.request.get("/admin/login")).text();
  expect(html.match(/name="email"/g)).toHaveLength(1);

  // Signed out, an admin page leads to the sign-in page, which remembers where to return.
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Forders$/);
  // The form reads ?next= in the browser; wait until it has, so the click carries it.
  await expect(page.locator("input[name=next]")).toHaveValue("/admin/orders");

  await page.getByLabel("Email").fill(process.env.E2E_ADMIN_EMAIL!);
  await page.getByLabel("Password").fill(process.env.E2E_ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin\/orders$/);

  await page.goto("/admin/login");
  await expect(page).toHaveURL(/\/admin$/);
});
