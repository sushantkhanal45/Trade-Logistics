import { defineConfig } from "@playwright/test";

/**
 * Run through `npm run test:e2e -w @pitl/web` (scripts/e2e.ts), which sets up the
 * throwaway database and the environment this file reads.
 */
const port = process.env.E2E_PORT ?? "3300";
// Set by scripts/e2e.ts after it has run `next build` (E2E_BUILD=1, as in CI).
const server = process.env.E2E_BUILD === "1" ? "start" : "dev";

if (!process.env.MONGODB_URI?.startsWith("mongodb://127.0.0.1")) {
  throw new Error("Run the browser tests with `npm run test:e2e -w @pitl/web`; it starts a throwaway database.");
}

export default defineConfig({
  testDir: "tests/e2e",
  // One database for every test; orders are also rate-limited per phone number.
  workers: 1,
  fullyParallel: false,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${port}`,
    // Microsoft Edge is on every Windows machine; set PW_CHANNEL=chromium after `npx playwright install chromium`.
    channel: process.env.PW_CHANNEL ?? "msedge",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `node ../../node_modules/next/dist/bin/next ${server} --port ${port}`,
    url: `http://localhost:${port}/en`,
    reuseExistingServer: false,
    timeout: 240_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
