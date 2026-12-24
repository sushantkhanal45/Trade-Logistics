import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { applyLaunchReset, planLaunchReset, RESET_COLLECTIONS } from "../../scripts/lib/launch-reset";

describe("launch reset", () => {
  let server: MongoMemoryServer;
  const db = () => mongoose.connection.db!;

  beforeAll(async () => {
    server = await MongoMemoryServer.create();
    await mongoose.connect(server.getUri("pitl_test"));
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await server?.stop();
  });

  beforeEach(async () => {
    await db().dropDatabase();
    const d = db();
    await d.collection("orders").insertMany([
      { orderNo: "PITL-2026-12-00001", customerName: "TEST One", createdAt: new Date("2026-12-23") },
      { orderNo: "PITL-2026-12-00002", customerName: "TEST Two", createdAt: new Date("2026-12-24") },
    ]);
    await d.collection("invoices").insertOne({ invoiceNo: "INV-2026-12-00001" });
    await d.collection("inquiries").insertOne({ refNo: "INQ-2026-12-00001", name: "TEST Enquiry", createdAt: new Date() });
    await d.collection("outboxjobs").insertOne({ kind: "sheet.sync", status: "DONE" });
    await d.collection("counters").insertMany([{ _id: "PITL-2026-12" as never, value: 2 }, { _id: "INV-2026-12" as never, value: 1 }]);
    // Kept:
    await d.collection("categories").insertOne({ slug: "grocery" });
    await d.collection("products").insertMany([{ slug: "basmati-rice-25kg" }, { slug: "real-product" }]);
    await d.collection("settings").insertOne({ _id: "contact.numbers" as never, value: [] });
    await d.collection("adminusers").insertOne({ email: "owner@example.com" });
    await d.collection("auditlogs").insertOne({ action: "login" });
  });

  it("lists what would go without changing anything", async () => {
    const plan = await planLaunchReset(db());
    expect(plan.counts).toMatchObject({ orders: 2, invoices: 1, inquiries: 1, quoterequests: 0, outboxjobs: 1, counters: 2 });
    expect(plan.orders.map((o) => `${o.orderNo} ${o.name}`)).toEqual(["PITL-2026-12-00001 TEST One", "PITL-2026-12-00002 TEST Two"]);
    expect(plan.inquiries).toMatchObject([{ refNo: "INQ-2026-12-00001", name: "TEST Enquiry" }]);
    expect(plan.demoProducts).toBe(1);
    expect(await db().collection("orders").countDocuments()).toBe(2);
  });

  it("empties the test collections and keeps the catalogue, settings, admins and audit log", async () => {
    const deleted = await applyLaunchReset(db());
    expect(deleted).toMatchObject({ orders: 2, invoices: 1, inquiries: 1, outboxjobs: 1, counters: 2 });
    for (const c of RESET_COLLECTIONS) expect(await db().collection(c).countDocuments()).toBe(0);
    for (const [c, n] of [["categories", 1], ["products", 2], ["settings", 1], ["adminusers", 1], ["auditlogs", 1]] as const) {
      expect(await db().collection(c).countDocuments()).toBe(n);
    }
  });
});
