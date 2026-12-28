import "server-only";
import webpush, { WebPushError, type RequestOptions } from "web-push";
import { z } from "zod";
import { connectDb } from "./db";
import { siteUrl } from "./site-url";
import { loadAlert } from "./admin/order-alerts";
import type { AdminAlert } from "./admin/alert-text";
import { PushDeviceModel } from "@/models";

/*
 * Order alerts by web push (FR-10, with email off): a new website order or a reported payment
 * reaches the owner's phone or computer even when no admin page is open. Each browser where
 * the owner switched alerts on (Orders → Order alerts) is stored in PushDeviceModel. Its push
 * service (Google's for Chrome, Microsoft's for Edge, Mozilla's, Apple's) delivers the message,
 * and the admin's service worker (public/admin-alerts-sw.js) shows it.
 *
 * Each message is encrypted for its device, so the push service can't read it. Sending goes
 * through the outbox (kind "push.send"), recorded in the same transaction as the order.
 */

/** How long a push service keeps an alert for a device that is switched off or offline. */
const TTL_SECONDS = 12 * 3600;
/** An alert this old when its turn comes (after retries) is no longer news, and is dropped. */
export const PUSH_MAX_AGE_MS = 6 * 3600 * 1000;
/** A push service that doesn't answer in this time counts as a failed try. */
const TIMEOUT_MS = 10_000;

export type PushKeys = { publicKey: string; privateKey: string };

/** The site's VAPID key pair (`npm run push:keys` makes one), or null while not set up. */
export function pushKeys(): PushKeys | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  return publicKey && privateKey ? { publicKey, privateKey } : null;
}

export const pushConfigured = () => pushKeys() !== null;

/**
 * Who to contact about these messages, sent to the push services with each one: the site's
 * address. A local run (http) uses a placeholder the services accept.
 */
function contact(): string {
  const set = process.env.VAPID_SUBJECT?.trim();
  if (set) return set;
  return siteUrl.protocol === "https:" ? siteUrl.origin : "mailto:alerts@pawan-trade.invalid";
}

/**
 * The push services a device's address may point at. Anything else is refused, so a request
 * can't make this server post to an address of its choosing.
 */
const PUSH_SERVICES = ["googleapis.com", "mozilla.com", "windows.com", "apple.com"];

function isPushService(endpoint: string): boolean {
  try {
    const { protocol, hostname } = new URL(endpoint);
    return protocol === "https:" && PUSH_SERVICES.some((d) => hostname === d || hostname.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

const base64url = z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/);

/** A browser's subscription as `PushSubscription.toJSON()` gives it. */
export const pushSubscriptionInput = z.object({
  endpoint: z.string().max(1000).refine(isPushService, "Not a push service address."),
  keys: z.object({ p256dh: base64url.max(200), auth: base64url.max(50) }),
});

/** What the service worker shows. `tag` is the alert's key, as the open admin uses it. */
export type PushMessage = { title: string; body: string; tag: string; href: string };

export const pushMessage = (a: Pick<AdminAlert, "key" | "title" | "body" | "href">): PushMessage => ({
  title: a.title,
  body: a.body,
  tag: a.key,
  href: a.href,
});

export type PushResult = { sent: number; removed: number; failed: string[] };

/**
 * Sends one message to every device. A device its push service no longer knows (404 or 410:
 * the browser was reset, or notifications were blocked there) is removed. Other failures are
 * returned, not thrown.
 */
export async function sendPush(message: PushMessage): Promise<PushResult> {
  const keys = pushKeys();
  const result: PushResult = { sent: 0, removed: 0, failed: [] };
  if (!keys) return result;
  await connectDb();
  // Only devices that subscribed with these keys can be sent to. One made with other keys
  // (on a developer's machine, say) is left for the server that has them.
  const devices = await PushDeviceModel.find({ serverKey: keys.publicKey }).lean();
  const payload = JSON.stringify(message);
  const options: RequestOptions = {
    vapidDetails: { subject: contact(), ...keys },
    TTL: TTL_SECONDS,
    urgency: "high",
    timeout: TIMEOUT_MS,
  };

  await Promise.all(
    devices.map(async (d) => {
      if (!d.keys) return; // the schema requires them; for the type checker
      try {
        await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.keys.p256dh, auth: d.keys.auth } }, payload, options);
        result.sent++;
        await PushDeviceModel.updateOne({ _id: d._id }, { $set: { lastSentAt: new Date() } });
      } catch (err) {
        if (err instanceof WebPushError && (err.statusCode === 404 || err.statusCode === 410)) {
          await PushDeviceModel.deleteOne({ _id: d._id });
          result.removed++;
          return;
        }
        const why = err instanceof WebPushError ? `HTTP ${err.statusCode}` : err instanceof Error ? err.message : String(err);
        result.failed.push(`${d.device || "a device"}: ${why}`.slice(0, 200));
      }
    }),
  );
  return result;
}

/**
 * The outbox's "push.send" job. Its key is the alert's key ("order:<id>" or
 * "payment:<id>:<time>"); the text is built now, from the order as it is. Throws only when
 * every device failed, so the outbox tries again later. A device that failed while others
 * got the alert isn't retried, so those don't get it twice.
 */
export async function deliverPushJob(key: string, now = new Date()): Promise<void> {
  const alert = await loadAlert(key);
  if (!alert) return; // order deleted since
  if (now.getTime() - Date.parse(alert.at) > PUSH_MAX_AGE_MS) return;
  const r = await sendPush(pushMessage(alert));
  if (r.sent === 0 && r.failed.length > 0) throw new Error(`push failed for every device: ${r.failed.join("; ")}`);
}

/** For Settings → Order alerts. */
export type PushDeviceRow = {
  id: string;
  endpoint: string;
  device: string;
  addedAt: string;
  lastSentAt: string | null;
  /** Made with other keys than this server's: it gets no alerts from here. */
  otherKeys: boolean;
};

export async function listPushDevices(): Promise<PushDeviceRow[]> {
  await connectDb();
  const key = pushKeys()?.publicKey;
  const rows = await PushDeviceModel.find().sort({ createdAt: 1 }).lean();
  return rows.map((d) => ({
    id: d._id.toString(),
    endpoint: d.endpoint,
    device: d.device || "Browser",
    addedAt: d.createdAt.toISOString(),
    lastSentAt: d.lastSentAt?.toISOString() ?? null,
    // Without keys here nothing is sent at all, which Settings says once for every device.
    otherKeys: key !== undefined && d.serverKey !== key,
  }));
}

/** A short name for a device, from its browser's user agent: "Chrome on Android". */
export function deviceLabel(userAgent: string): string {
  const ua = userAgent;
  const browser = /Edg(e|A|iOS)?\//.test(ua)
    ? "Edge"
    : /SamsungBrowser\//.test(ua)
      ? "Samsung Internet"
      : /OPR\/|Opera/.test(ua)
        ? "Opera"
        : /Firefox\/|FxiOS\//.test(ua)
          ? "Firefox"
          : /Chrome\/|CriOS\//.test(ua)
            ? "Chrome"
            : /Safari\//.test(ua)
              ? "Safari"
              : "Browser";
  // iPads report themselves as a Mac, so one shows as "Safari on Mac".
  const system = /Android/.test(ua)
    ? "Android"
    : /iPhone/.test(ua)
      ? "iPhone"
      : /iPad/.test(ua)
        ? "iPad"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X|Macintosh/.test(ua)
            ? "Mac"
            : /CrOS/.test(ua)
              ? "Chromebook"
              : /Linux/.test(ua)
                ? "Linux"
                : null;
  return system ? `${browser} on ${system}` : browser;
}
