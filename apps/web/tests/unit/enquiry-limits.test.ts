import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { deletionDay, deletionWarning } from "@/lib/admin/enquiry-expiry";
import { allowContact, connectionOf, MAX_PER_CONNECTION, MAX_PER_MOBILE } from "@/lib/leads/limit";
import { AuditLogModel, ContactLimitModel, InquiryModel } from "@/models";
import { LEAD_STATUSES } from "@/models/enums";

vi.mock("@/lib/db", () => ({ connectDb: async () => {} }));

const DAY = 24 * 3600 * 1000;

describe("when staff are told an enquiry will be deleted", () => {
  const arrived = "2026-12-04T06:00:00Z";
  it("gives the day a year on", () => expect(deletionDay(arrived)).toBe("4 Dec 2027"));
  it("warns only in the last 30 days", () => {
    const left = (days: number) => deletionWarning(arrived, Date.parse(arrived) + (365 - days) * DAY);
    expect([left(300), left(31), left(30), left(2), left(1), left(0)]).toEqual([
      null, null, "Deletes in 30 days", "Deletes in 2 days", "Deletes within a day", "Deletes within a day",
    ]);
  });
});

describe("enquiry limits and clean-up", () => {
  let replSet: MongoMemoryReplSet;
  beforeAll(async () => {
    // MongoDB normally looks for expired records once a minute; here, every second.
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: "wiredTiger", args: ["--setParameter", "ttlMonitorSleepSecs=1"] },
    });
    await mongoose.connect(replSet.getUri("pitl_test"));
    await Promise.all([InquiryModel.init(), AuditLogModel.init()]);
  });
  afterAll(async () => {
    await mongoose.disconnect();
    await replSet?.stop();
  });

  it("allows a few messages an hour from one number, then again the next hour", async () => {
    const send = (mobile: string, at = Date.now()) => allowContact(mobile, null, at);
    const now = Date.now();
    for (let i = 0; i < MAX_PER_MOBILE; i++) expect(await send("9800000001", now)).toBe(true);
    expect(await send("9800000001", now)).toBe(false);
    expect(await send("9800000002", now)).toBe(true);
    expect(await send("9800000001", now + 3600 * 1000)).toBe(true);
  });

  it("limits one connection even when the number changes every time", async () => {
    const now = Date.now();
    const sent = await Promise.all(Array.from({ length: MAX_PER_CONNECTION + 5 }, (_, i) => allowContact(`98100000${10 + i}`, "203.0.113.7", now)));
    expect(sent.filter(Boolean)).toHaveLength(MAX_PER_CONNECTION);
  });

  it("stores no number or address, only a hash", async () => {
    const all = JSON.stringify(await ContactLimitModel.find().lean());
    expect(all).not.toContain("9800000001");
    expect(all).not.toContain("203.0.113.7");
  });

  it("reads the sender's address from the host's headers", () => {
    expect(connectionOf(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(connectionOf(new Headers())).toBeNull();
  });

  it("deletes every enquiry over 365 days old, whatever its status, and nothing newer", async () => {
    const at = (days: number) => new Date(Date.now() - days * DAY);
    const make = (days: number, status: string, n: number) => ({ refNo: `INQ-${days}-${n}`, type: "CONTACT", name: "A", mobile: "9800000001", message: "Hi", status, createdAt: at(days) });
    await InquiryModel.collection.insertMany(LEAD_STATUSES.flatMap((s, n) => [make(366, s, n), make(364, s, n)]));
    await AuditLogModel.collection.insertMany(
      ["Inquiry", "Order"].flatMap((entity) => [366, 364].map((d) => ({ action: "note", entity, entityId: `${d}`, createdAt: at(d) }))),
    );
    await vi.waitFor(async () => expect(await InquiryModel.countDocuments()).toBe(LEAD_STATUSES.length), { timeout: 20_000, interval: 300 });
    expect((await InquiryModel.find().lean()).every((i) => i.refNo.startsWith("INQ-364-"))).toBe(true);
    // Notes on enquiries go with them; the history of orders stays.
    await vi.waitFor(async () => expect(await AuditLogModel.countDocuments()).toBe(3), { timeout: 20_000, interval: 300 });
    expect(await AuditLogModel.countDocuments({ entity: "Order" })).toBe(2);
  }, 45_000);
});
