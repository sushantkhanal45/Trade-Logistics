import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { nextReference, referencePeriod } from "@/lib/reference-number";
import { CounterModel } from "@/models";

describe("referencePeriod", () => {
  it("uses Nepal time (UTC+5:45) for the month", () => {
    expect(referencePeriod(new Date("2026-12-31T18:00:00Z"))).toEqual({ year: "2026", month: "12" });
    expect(referencePeriod(new Date("2026-12-31T18:15:00Z"))).toEqual({ year: "2027", month: "01" });
  });
});

// A throwaway replica set: transactions (gap-free invoice numbers) need one.
describe("nextReference", () => {
  let replSet: MongoMemoryReplSet;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
    await mongoose.connect(replSet.getUri("pitl_test"));
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await replSet?.stop();
  });

  beforeEach(async () => {
    await CounterModel.deleteMany({});
  });

  const prefix = (series: string) => {
    const { year, month } = referencePeriod();
    return `${series}-${year}-${month}-`;
  };

  it("numbers each series from 00001, separately", async () => {
    expect(await nextReference("PITL")).toBe(`${prefix("PITL")}00001`);
    expect(await nextReference("PITL")).toBe(`${prefix("PITL")}00002`);
    expect(await nextReference("INV")).toBe(`${prefix("INV")}00001`);
  });

  it("never hands out the same number twice under concurrent requests", async () => {
    const refs = await Promise.all(Array.from({ length: 25 }, () => nextReference("RFQ")));
    const numbers = refs.map((r) => Number(r.slice(-5))).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
  });

  it("gives the number back when the transaction is aborted, so invoice numbers have no gaps", async () => {
    await expect(
      mongoose.connection.transaction(async (session) => {
        await nextReference("INV", session);
        throw new Error("invoice failed");
      }),
    ).rejects.toThrow("invoice failed");
    expect(await nextReference("INV")).toBe(`${prefix("INV")}00001`);
  });
});
