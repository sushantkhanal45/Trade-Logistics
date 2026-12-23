import { describe, expect, it } from "vitest";
import { filterParams, hasFilters, nepalDayStart, orderFilterQuery, parseOrderFilters } from "@/lib/admin/order-filters";

const params = (p: Record<string, string>) => (k: string) => p[k];

describe("nepalDayStart", () => {
  it("is midnight in Nepal (UTC+5:45)", () => {
    expect(nepalDayStart("2026-12-05")?.toISOString()).toBe("2026-12-04T18:15:00.000Z");
  });

  it("rejects dates that don't exist or aren't YYYY-MM-DD", () => {
    for (const bad of ["2026-02-30", "2026-13-01", "5/12/2026", "2026-12-5", "", "2026-12-05T00:00"]) {
      expect(nepalDayStart(bad)).toBeNull();
    }
  });
});

describe("parseOrderFilters", () => {
  it("keeps valid filters, normalising case", () => {
    expect(parseOrderFilters(params({ country: "in", from: "2026-12-01", to: "2026-12-22", method: "qr" }))).toEqual({
      country: "IN",
      from: "2026-12-01",
      to: "2026-12-22",
      method: "QR",
    });
    expect(parseOrderFilters(params({ country: "abroad" }))).toEqual({ country: "ABROAD" });
  });

  it("drops anything it doesn't recognise rather than guessing", () => {
    const f = parseOrderFilters(params({ country: "ZZ", from: "yesterday", to: "2026-02-31", method: "CARD" }));
    expect(f).toEqual({});
    expect(hasFilters(f)).toBe(false);
  });

  it("swaps dates entered the wrong way round", () => {
    expect(parseOrderFilters(params({ from: "2026-12-22", to: "2026-12-01" }))).toEqual({ from: "2026-12-01", to: "2026-12-22" });
  });

  it("ignores an empty field from the form", () => {
    expect(parseOrderFilters(params({ country: "", from: "", to: "", method: "" }))).toEqual({});
  });
});

describe("orderFilterQuery", () => {
  it("matches one country, or every country but Nepal", () => {
    expect(orderFilterQuery({ country: "IN" })).toEqual({ country: "IN" });
    expect(orderFilterQuery({ country: "ABROAD" })).toEqual({ country: { $ne: "NP" } });
  });

  it("includes the whole of the last day, counted in Nepal time", () => {
    const q = orderFilterQuery({ from: "2026-12-01", to: "2026-12-05" }) as { createdAt: { $gte: Date; $lt: Date } };
    expect(q.createdAt.$gte.toISOString()).toBe("2026-11-30T18:15:00.000Z");
    expect(q.createdAt.$lt.toISOString()).toBe("2026-12-05T18:15:00.000Z");
  });

  it("allows an open-ended range", () => {
    expect(Object.keys((orderFilterQuery({ from: "2026-12-01" }) as { createdAt: object }).createdAt)).toEqual(["$gte"]);
    expect(Object.keys((orderFilterQuery({ to: "2026-12-01" }) as { createdAt: object }).createdAt)).toEqual(["$lt"]);
  });

  it("filters by payment method, and adds nothing when no filter is set", () => {
    expect(orderFilterQuery({ method: "CASH" })).toEqual({ paymentMethod: "CASH" });
    expect(orderFilterQuery({})).toEqual({});
  });
});

describe("filterParams", () => {
  it("round-trips through the URL", () => {
    const f = { country: "ABROAD", from: "2026-12-01", to: "2026-12-05", method: "QR" as const };
    expect(parseOrderFilters(params(filterParams(f)))).toEqual(f);
  });
});
