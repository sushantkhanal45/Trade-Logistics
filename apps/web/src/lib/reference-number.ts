import "server-only";
import type { ClientSession } from "mongoose";
import { nextSequence } from "@/models";

export type ReferenceSeries = "RFQ" | "INQ" | "PITL" | "INV";

/**
 * Year and month in Nepal time. The PRD leaves AD vs Bikram Sambat open; this is the
 * single place to change if the client picks BS (it also decides the Google Sheet tab).
 */
export function referencePeriod(date = new Date()): { year: string; month: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return { year: get("year"), month: get("month") };
}

/** e.g. RFQ-2026-12-00001. Sequence restarts each month, per series. */
export async function nextReference(series: ReferenceSeries, session?: ClientSession): Promise<string> {
  const { year, month } = referencePeriod();
  const key = `${series}-${year}-${month}`;
  const n = await nextSequence(key, session);
  return `${key}-${String(n).padStart(5, "0")}`;
}
