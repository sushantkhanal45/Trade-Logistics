import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { enqueueBuyerConfirmation, enqueueEmail, enqueueSheetSync } from "@/lib/outbox";
import { OutboxJobModel } from "@/models";

/*
 * Emails are queued only while email is set up. Without it the jobs could never run, and a
 * backlog of old order emails sent the day email is switched on would confuse buyers.
 * Google Sheet copies are queued either way: those are safe to catch up later.
 */

const EMAIL_ENV = ["RESEND_API_KEY", "EMAIL_FROM", "OWNER_EMAIL"] as const;
const ORDER_ID = new mongoose.Types.ObjectId().toString();

let replSet: MongoMemoryReplSet;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  await mongoose.connect(replSet.getUri("pitl_outbox_email"));
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet?.stop();
});

beforeEach(async () => {
  await OutboxJobModel.deleteMany({});
  process.env.OUTBOX_SECRET = "test-secret-for-outbox-email-0123456789";
});

afterEach(() => {
  for (const key of [...EMAIL_ENV, "OUTBOX_SECRET"]) delete process.env[key];
});

function setUpEmail() {
  process.env.RESEND_API_KEY = "re_test";
  process.env.EMAIL_FROM = "Pawan Trade <orders@example.com>";
  process.env.OWNER_EMAIL = "owner@example.com";
}

const emailJobs = () => OutboxJobModel.countDocuments({ kind: "email.send" });

describe("while email is not set up", () => {
  it("queues no owner alerts or buyer updates", async () => {
    await enqueueEmail("owner.order", ORDER_ID);
    await enqueueEmail("buyer.invoice", ORDER_ID);
    expect(await emailJobs()).toBe(0);
  });

  it("queues no order confirmation", async () => {
    await enqueueBuyerConfirmation(ORDER_ID, "buyer-token");
    expect(await emailJobs()).toBe(0);
  });

  it("counts a half set-up as not set up", async () => {
    process.env.RESEND_API_KEY = "re_test";
    await enqueueEmail("owner.order", ORDER_ID);
    expect(await emailJobs()).toBe(0);
  });

  it("still queues the Google Sheet copy", async () => {
    await enqueueSheetSync("Order", ORDER_ID);
    expect(await OutboxJobModel.countDocuments({ kind: "sheet.sync" })).toBe(1);
  });
});

describe("once email is set up", () => {
  it("queues each email as its own job", async () => {
    setUpEmail();
    await enqueueEmail("owner.order", ORDER_ID);
    await enqueueEmail("buyer.invoice", ORDER_ID);
    expect(await emailJobs()).toBe(2);
  });

  it("queues the order confirmation with the link sealed, not in plain text", async () => {
    setUpEmail();
    await enqueueBuyerConfirmation(ORDER_ID, "buyer-token");
    const job = await OutboxJobModel.findOne({ kind: "email.send" }).lean();
    expect(job?.key).toMatch(new RegExp(`^buyer\\.order:${ORDER_ID}:`));
    expect(job?.payload).toBeTruthy();
    expect(job?.payload).not.toContain("buyer-token");
  });
});
