/**
 * Launch-day reset: deletes the test orders, invoices, enquiries, queued sheet and email
 * jobs and the number counters, so the first real order is PITL-YYYY-MM-00001.
 * Categories, products, settings, admin users and the audit log are kept.
 *
 * Run: npm run launch:reset -w @pitl/web                              (shows what would go; changes nothing)
 *      npm run launch:reset -w @pitl/web -- --apply --confirm <db>   (deletes; <db> is the database name shown)
 * Reads MONGODB_URI from .env.
 */
import { config } from "dotenv";
import mongoose from "mongoose";
import { applyLaunchReset, planLaunchReset, RESET_COLLECTIONS } from "./lib/launch-reset";

config({ path: ".env", quiet: true });

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const confirm = args[args.indexOf("--confirm") + 1];

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set in .env");
  await mongoose.connect(uri);
  const db = mongoose.connection.db!;
  const name = db.databaseName;

  const plan = await planLaunchReset(db);
  console.log(`Database: ${name}\n`);
  console.log("Would delete:");
  for (const c of RESET_COLLECTIONS) console.log(`  ${c.padEnd(14)} ${plan.counts[c]}`);
  if (plan.orders.length) {
    console.log("\nOrders:");
    for (const o of plan.orders) console.log(`  ${o.orderNo}  ${day(o.createdAt)}  ${o.name}`);
  }
  if (plan.inquiries.length) {
    console.log("\nEnquiries:");
    for (const i of plan.inquiries) console.log(`  ${i.refNo}  ${day(i.createdAt)}  ${i.name}`);
  }
  console.log("\nKept: categories, products, settings, admin users, audit log.");
  if (plan.demoProducts) {
    console.log(`Demo products still in: ${plan.demoProducts}. Remove them in Admin > Products > Import / export once the real ones are in.`);
  }

  if (!apply) {
    console.log(`\nNothing was changed. To delete, run again with: --apply --confirm ${name}`);
    return;
  }
  if (confirm !== name) {
    console.error(`\n--confirm must be the database name (${name}). Nothing was changed.`);
    process.exitCode = 1;
    return;
  }

  const deleted = await applyLaunchReset(db);
  console.log("\nDeleted:");
  for (const [c, n] of Object.entries(deleted)) console.log(`  ${c.padEnd(14)} ${n}`);
  console.log("\nNext order will be numbered 00001. Delete the test rows from the Google Sheet by hand.");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
