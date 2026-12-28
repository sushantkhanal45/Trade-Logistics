/**
 * Browser tests against a throwaway database, never Atlas.
 *
 *   npm run test:e2e -w @pitl/web               all tests
 *   npm run test:e2e -w @pitl/web -- --headed   watch the browser
 *   E2E_BUILD=1 npm run test:e2e -w @pitl/web   against a production build (what CI runs)
 *
 * Starts an in-memory MongoDB replica set, loads the demo catalogue, creates a test admin,
 * then runs Playwright, which starts `next dev` on port 3300 with its own build folder
 * (.next-e2e). Email, Google Sheets, Cloudinary and push alerts are switched off so nothing
 * leaves the machine. The database is deleted when the run ends.
 *
 * With E2E_BUILD=1 it runs `next build` against the seeded database first and Playwright
 * starts `next start` instead. `next dev` compiles each page on its first visit and, on a
 * busy 2-core CI runner, can take 30 s or more to answer, which pushes long tests past their
 * time limit; a production server answers in milliseconds, like the live site.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

const PORT = "3300";
const PRODUCTION_BUILD = process.env.E2E_BUILD === "1";

function run(args: string[], env: NodeJS.ProcessEnv): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { env, stdio: "inherit" });
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

async function main(): Promise<number> {
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  let code = 1;
  try {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      MONGODB_URI: replSet.getUri("pitl_e2e"),
      NEXT_DIST_DIR: ".next-e2e",
      E2E_PORT: PORT,
      NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
      E2E_ADMIN_EMAIL: "e2e-owner@test.local",
      E2E_ADMIN_PASSWORD: randomBytes(12).toString("base64url"),
      // Empty values are kept by Next.js and the scripts, so the real keys in .env are never used.
      RESEND_API_KEY: "",
      EMAIL_FROM: "",
      OWNER_EMAIL: "",
      OUTBOX_SECRET: "",
      CRON_SECRET: "",
      GOOGLE_SCRIPT_URL: "",
      GOOGLE_SCRIPT_SECRET: "",
      CLOUDINARY_CLOUD_NAME: "",
      CLOUDINARY_API_KEY: "",
      CLOUDINARY_API_SECRET: "",
      // Push alerts would go out through Google's or Microsoft's push service. Off, the admin
      // shows alerts only while it is open, which the alert tests check.
      VAPID_PUBLIC_KEY: "",
      VAPID_PRIVATE_KEY: "",
      VAPID_SUBJECT: "",
    };

    if ((await run(["--import", "tsx", "scripts/seed.ts"], env)) !== 0) throw new Error("Seeding failed.");
    const admin = { ...env, ADMIN_EMAIL: env.E2E_ADMIN_EMAIL, ADMIN_NAME: "E2E Owner", ADMIN_PASSWORD: env.E2E_ADMIN_PASSWORD };
    if ((await run(["--import", "tsx", "scripts/create-admin.ts"], admin)) !== 0) throw new Error("Creating the admin failed.");

    // The demo catalogue has nothing open for export; the international test needs one product that is.
    await mongoose.connect(env.MONGODB_URI!);
    await mongoose.connection.collection("products").updateOne({ slug: "basmati-rice-25kg" }, { $set: { availableForExport: true } });
    await mongoose.disconnect();

    // After seeding: the build prerenders the catalogue pages from this database.
    if (PRODUCTION_BUILD && (await run(["../../node_modules/next/dist/bin/next", "build"], env)) !== 0) {
      throw new Error("The production build failed.");
    }

    code = await run(["../../node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)], env);
  } catch (err) {
    console.error(err);
  } finally {
    await replSet.stop();
  }
  return code;
}

main().then((code) => process.exit(code));
