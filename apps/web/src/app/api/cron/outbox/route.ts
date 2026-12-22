import { createHash, timingSafeEqual } from "node:crypto";
import { deliverOutbox } from "@/lib/outbox";

/**
 * Retries outbox jobs (Google Sheet rows and emails) that failed earlier. Scheduled once a
 * day in apps/web/vercel.json (the Vercel Hobby limit); Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`
 * by itself when CRON_SECRET is set. New jobs don't wait for it: each request that adds
 * one also starts a delivery.
 */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response("CRON_SECRET is not set.", { status: 503 });
  if (!matches(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return new Response("Unauthorized", { status: 401 });
  }
  return Response.json(await deliverOutbox());
}

/** Constant-time comparison (hashing first makes the lengths equal). */
function matches(given: string, expected: string): boolean {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(given), digest(expected));
}
