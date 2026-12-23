import { describe, expect, it } from "vitest";
import { addDays, formatDay, isPreferredDateAllowed, nepalToday, parseDay, preferredDateRange } from "@/lib/calendar-day";

describe("calendar days", () => {
  it("parses real dates only, as midnight UTC", () => {
    expect(parseDay("2027-01-05")?.toISOString()).toBe("2027-01-05T00:00:00.000Z");
    expect(parseDay("2028-02-29")).not.toBeNull();
    for (const bad of ["2027-02-29", "2027-13-01", "2027-1-5", "", "05/01/2027"]) expect(parseDay(bad)).toBeNull();
  });

  it("uses the Nepal date, which starts 5:45 before UTC midnight", () => {
    // 18:14 UTC on 4 Jan is 23:59 in Nepal; 18:15 UTC is already 5 Jan there.
    expect(nepalToday(new Date("2027-01-04T18:14:00Z"))).toBe("2027-01-04");
    expect(nepalToday(new Date("2027-01-04T18:15:00Z"))).toBe("2027-01-05");
  });

  it("allows today in Nepal up to a year ahead", () => {
    const now = new Date("2027-01-04T18:15:00Z"); // 5 Jan in Nepal
    expect(preferredDateRange(now)).toEqual({ min: "2027-01-05", max: "2028-01-05" });
    expect(isPreferredDateAllowed("2027-01-04", now)).toBe(false);
    expect(isPreferredDateAllowed("2027-01-05", now)).toBe(true);
    expect(isPreferredDateAllowed("2028-01-05", now)).toBe(true);
    expect(isPreferredDateAllowed("2028-01-06", now)).toBe(false);
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("formats the stored day the same in any time zone", () => {
    expect(formatDay(parseDay("2027-01-05")!)).toBe("5 Jan 2027");
  });
});
