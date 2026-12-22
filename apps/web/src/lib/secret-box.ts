import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/*
 * Small authenticated encryption for values that must wait in the database, such as the
 * buyer's private order-link token inside a queued confirmation email. Orders store only
 * the token's hash; this keeps the queued copy from being readable either.
 *
 * AES-256-GCM, key = SHA-256 of OUTBOX_SECRET (any long random string; changing it makes
 * sealed values unreadable, which only skips the emails still waiting).
 */

const VERSION = "v1";

function key(): Buffer | null {
  const secret = process.env.OUTBOX_SECRET;
  return secret ? createHash("sha256").update(secret).digest() : null;
}

export const secretBoxConfigured = () => key() !== null;

const b64 = (b: Buffer) => b.toString("base64url");

/** Encrypts a JSON value. Throws if OUTBOX_SECRET is not set; check secretBoxConfigured() first. */
export function seal(value: unknown): string {
  const k = key();
  if (!k) throw new Error("OUTBOX_SECRET is not set.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return [VERSION, b64(iv), b64(cipher.getAuthTag()), b64(data)].join(".");
}

/** Decrypts a sealed value, or returns null if it is missing, tampered with, or sealed with another secret. */
export function open<T>(sealed: string | null | undefined): T | null {
  const k = key();
  if (!k || !sealed) return null;
  const [version, iv, tag, data] = sealed.split(".");
  if (version !== VERSION || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    const plain = Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]);
    return JSON.parse(plain.toString("utf8")) as T;
  } catch {
    return null;
  }
}
