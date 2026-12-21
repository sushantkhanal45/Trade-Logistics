import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { io } from "next/cache";
import type { Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { AdminSessionModel } from "@/models";

/** Read by proxy.ts for its optimistic redirect; keep the two in step. */
export const SESSION_COOKIE = "pitl_admin";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // one working day; staff sign in again after

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(adminId: Types.ObjectId): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const userAgent = (await headers()).get("user-agent")?.slice(0, 200);

  await connectDb();
  await AdminSessionModel.create({ tokenHash: hashToken(token), adminId, expiresAt, userAgent });

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/admin",
    expires: expiresAt,
  });
}

/** The admin id for the request's session cookie, or null if missing, unknown or expired. */
export async function readSession(): Promise<Types.ObjectId | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  // Expiry is checked against the clock, so this must run per request, never in a prerender.
  await io();
  await connectDb();
  const session = await AdminSessionModel.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() }, // the TTL monitor runs about once a minute, so check here too
  })
    .select("adminId")
    .lean();
  return session?.adminId ?? null;
}

export async function deleteSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await connectDb();
    await AdminSessionModel.deleteOne({ tokenHash: hashToken(token) });
  }
  jar.delete({ name: SESSION_COOKIE, path: "/admin" });
}
