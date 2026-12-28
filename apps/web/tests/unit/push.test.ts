/**
 * Order alerts by web push (lib/push.ts, actions/admin/push.ts), against a real (in-memory)
 * MongoDB. The push services are faked: web-push's sendNotification is a mock, so nothing
 * leaves the machine. The admin session is stubbed: the admin below is "signed in".
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose, { Types } from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

const ADMIN = { id: new Types.ObjectId().toString(), name: "Test Owner", email: "owner@test.local" };

const push = vi.hoisted(() => {
  class WebPushError extends Error {
    constructor(
      message: string,
      readonly statusCode: number,
    ) {
      super(message);
    }
  }
  return { sendNotification: vi.fn(), WebPushError, userAgent: "" };
});

vi.mock("web-push", () => ({ default: { sendNotification: push.sendNotification }, WebPushError: push.WebPushError }));
vi.mock("@/lib/auth/dal", () => ({ requireAdmin: async () => ADMIN, getCurrentAdmin: async () => ADMIN }));
vi.mock("next/cache", () => ({ updateTag: vi.fn(), revalidatePath: vi.fn(), cacheTag: vi.fn(), cacheLife: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "user-agent": push.userAgent }) }));

const { deliverPushJob, deviceLabel, listPushDevices, sendPush, PUSH_MAX_AGE_MS } = await import("@/lib/push");
const { removePushDevice, removePushSubscription, savePushSubscription, sendTestPush } = await import("@/actions/admin/push");
const { deliverOutbox, enqueuePush } = await import("@/lib/outbox");
const { orderAlertKey, paymentAlertKey } = await import("@/lib/admin/alert-text");
const { AuditLogModel, OrderModel, OutboxJobModel, PushDeviceModel } = await import("@/models");

const KEY = "BPublicKeyOfThisServer";
const UA = {
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
};

const FCM = "https://fcm.googleapis.com/fcm/send/abc123";
const subscription = (endpoint = FCM, auth = "authsecret") => ({ endpoint, keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth } });

async function device(over: Record<string, unknown> = {}) {
  const d = await PushDeviceModel.create({
    endpoint: `https://fcm.googleapis.com/fcm/send/${new Types.ObjectId()}`,
    keys: { p256dh: "p256", auth: "auth" },
    serverKey: KEY,
    adminId: ADMIN.id,
    device: "Chrome on Android",
    ...over,
  });
  return d._id.toString();
}

let n = 0;
async function order(over: Record<string, unknown> = {}) {
  n += 1;
  const [o] = await OrderModel.create([
    {
      orderNo: `PITL-2026-12-${String(n).padStart(5, "0")}`,
      accessTokenHash: `hash-${n}`,
      status: "PENDING_PAYMENT",
      locale: "en",
      customerName: "Asha Buyer",
      mobile: "9800000001",
      country: "NP",
      fulfilment: "DELIVERY",
      address: "Ward 5",
      city: "Kapilvastu",
      paymentMethod: "QR",
      items: [{ productId: null, name: "Masoor Dal", unit: "kg", quantity: 5, unitPricePaisa: 16_500, lineTotalPaisa: 82_500 }],
      subtotalPaisa: 82_500,
      deliveryChargePaisa: 0,
      totalPaisa: 82_500,
      ...over,
    },
  ]);
  return o;
}

/** What the last sendNotification call was asked to deliver. */
const sent = (call = -1) => {
  const [sub, payload, options] = push.sendNotification.mock.calls.at(call)!;
  return { sub, message: JSON.parse(payload as string), options };
};

let replSet: MongoMemoryReplSet;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  process.env.MONGODB_URI = replSet.getUri("pitl_push");
  const { connectDb } = await import("@/lib/db");
  await connectDb();
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet?.stop();
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await PushDeviceModel.syncIndexes();
  process.env.VAPID_PUBLIC_KEY = KEY;
  process.env.VAPID_PRIVATE_KEY = "private-key-of-this-server";
  delete process.env.VAPID_SUBJECT;
  push.sendNotification.mockReset().mockResolvedValue({ statusCode: 201 });
  push.userAgent = UA.android;
});

describe("deviceLabel", () => {
  it("names the browser and system", () => {
    expect(deviceLabel(UA.android)).toBe("Chrome on Android");
    expect(deviceLabel(UA.edge)).toBe("Edge on Windows");
    expect(deviceLabel(UA.iphone)).toBe("Safari on iPhone");
    expect(deviceLabel("Mozilla/5.0 (Windows NT 10.0; rv:133.0) Gecko/20100101 Firefox/133.0")).toBe("Firefox on Windows");
    expect(deviceLabel("Mozilla/5.0 (Linux; Android 14) SamsungBrowser/26.0 Chrome/122.0 Mobile Safari/537.36")).toBe(
      "Samsung Internet on Android",
    );
    expect(deviceLabel("")).toBe("Browser");
  });
});

describe("savePushSubscription", () => {
  it("stores a new device once, named from its browser, and records it", async () => {
    expect(await savePushSubscription(subscription())).toEqual({ ok: true });
    // Every visit while alerts are on saves again; a browser may have changed its keys.
    expect(await savePushSubscription(subscription(FCM, "newauth"))).toEqual({ ok: true });

    const all = await PushDeviceModel.find().lean();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ endpoint: FCM, device: "Chrome on Android", serverKey: KEY, keys: { auth: "newauth" } });
    expect(all[0].adminId.toString()).toBe(ADMIN.id);
    expect(await AuditLogModel.countDocuments({ action: "push.device-added" })).toBe(1);
  });

  it("refuses addresses that aren't a known push service, so the server can't be sent elsewhere", async () => {
    for (const endpoint of [
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://evil.example/fcm.googleapis.com",
      "https://googleapis.com.evil.example/x",
      "https://169.254.169.254/latest/meta-data",
    ]) {
      expect(await savePushSubscription(subscription(endpoint))).toEqual({ ok: false });
    }
    expect(await savePushSubscription({ endpoint: FCM })).toEqual({ ok: false });
    expect(await savePushSubscription("not an object")).toEqual({ ok: false });
    expect(await PushDeviceModel.countDocuments()).toBe(0);
  });

  it("accepts the other push services", async () => {
    for (const endpoint of [
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://wns2-par02p.notify.windows.com/w/?token=abc",
      "https://web.push.apple.com/QGuQyavXutnMH",
    ]) {
      expect(await savePushSubscription(subscription(endpoint))).toEqual({ ok: true });
    }
  });

  it("saves nothing while push isn't set up on the server", async () => {
    delete process.env.VAPID_PUBLIC_KEY;
    expect(await savePushSubscription(subscription())).toEqual({ ok: false });
    expect(await PushDeviceModel.countDocuments()).toBe(0);
  });
});

describe("removing devices", () => {
  it("switching alerts off removes this browser, and is recorded", async () => {
    await savePushSubscription(subscription());
    await removePushSubscription(FCM);
    expect(await PushDeviceModel.countDocuments()).toBe(0);
    expect(await AuditLogModel.countDocuments({ action: "push.device-removed" })).toBe(1);
  });

  it("Settings removes a device by its id", async () => {
    const id = await device();
    expect(await removePushDevice(id)).toEqual({ ok: true });
    expect(await PushDeviceModel.countDocuments()).toBe(0);
    expect(await removePushDevice("not-an-id")).toEqual({ ok: false });
  });
});

describe("sendPush", () => {
  it("sends to devices made with this server's keys and notes when each last got one", async () => {
    const mine = await device();
    await device({ serverKey: "BKeysOfAnotherServer" });

    const r = await sendPush({ title: "New order", body: "Asha", tag: "order:1", href: "/admin/orders/1" });
    expect(r).toEqual({ sent: 1, removed: 0, failed: [] });
    expect(push.sendNotification).toHaveBeenCalledTimes(1);

    const { message, options } = sent();
    expect(message).toEqual({ title: "New order", body: "Asha", tag: "order:1", href: "/admin/orders/1" });
    expect(options).toMatchObject({ TTL: 12 * 3600, urgency: "high", vapidDetails: { publicKey: KEY } });
    // A local server has no https address to give the push services: a placeholder.
    expect(options.vapidDetails.subject).toMatch(/^mailto:/);
    expect((await PushDeviceModel.findById(mine).lean())?.lastSentAt).toBeInstanceOf(Date);
  });

  it("removes a device its push service no longer knows, and reports other failures", async () => {
    const gone = await device({ device: "Old phone" });
    const down = await device({ device: "Edge on Windows" });
    push.sendNotification.mockImplementation(async (sub: { endpoint: string }) => {
      const id = sub.endpoint === (await PushDeviceModel.findById(gone).lean())?.endpoint ? 410 : 503;
      throw new push.WebPushError("rejected", id);
    });

    const r = await sendPush({ title: "t", body: "b", tag: "x", href: "/admin" });
    expect(r).toEqual({ sent: 0, removed: 1, failed: ["Edge on Windows: HTTP 503"] });
    expect(await PushDeviceModel.findById(gone)).toBeNull();
    expect(await PushDeviceModel.findById(down)).not.toBeNull();
  });

  it("does nothing without keys", async () => {
    await device();
    delete process.env.VAPID_PRIVATE_KEY;
    expect(await sendPush({ title: "t", body: "b", tag: "x", href: "/admin" })).toEqual({ sent: 0, removed: 0, failed: [] });
    expect(push.sendNotification).not.toHaveBeenCalled();
  });
});

describe("deliverPushJob", () => {
  it("tells of a new order, written from the order as it is now", async () => {
    await device();
    const o = await order();
    const key = orderAlertKey(o._id.toString());
    await deliverPushJob(key, o.createdAt);

    const { message } = sent();
    expect(message.title).toBe(`New order ${o.orderNo}`);
    expect(message.body.replace(/\s/g, " ")).toBe("Asha Buyer · NPR 825 · Waiting for payment");
    expect(message.tag).toBe(key);
    expect(message.href).toBe(`/admin/orders/${o._id}`);
  });

  it("tells of a reported payment with its transaction ID", async () => {
    await device();
    const reportedAt = new Date();
    const o = await order({ status: "PAYMENT_SUBMITTED", transactionId: "FT2412ABC", paymentReportedAt: reportedAt });
    await deliverPushJob(paymentAlertKey(o._id.toString(), reportedAt), reportedAt);
    expect(sent().message.title).toBe(`Payment to verify: ${o.orderNo}`);
    expect(sent().message.body).toContain("Transaction ID FT2412ABC");
  });

  it("drops an alert that is no longer news, or whose order is gone", async () => {
    await device();
    const o = await order();
    await deliverPushJob(orderAlertKey(o._id.toString()), new Date(o.createdAt.getTime() + PUSH_MAX_AGE_MS + 1000));
    await deliverPushJob(orderAlertKey(new Types.ObjectId().toString()));
    await deliverPushJob("order:not-an-id");
    expect(push.sendNotification).not.toHaveBeenCalled();
  });

  it("fails, to be tried again, only when no device got it", async () => {
    await device({ device: "Phone" });
    const o = await order();
    const key = orderAlertKey(o._id.toString());
    push.sendNotification.mockRejectedValue(new push.WebPushError("down", 503));
    await expect(deliverPushJob(key, o.createdAt)).rejects.toThrow(/every device/);

    // One got it: a retry would show it twice there.
    await device({ device: "Laptop" });
    push.sendNotification.mockReset().mockResolvedValueOnce({ statusCode: 201 }).mockRejectedValueOnce(new push.WebPushError("down", 503));
    await expect(deliverPushJob(key, o.createdAt)).resolves.toBeUndefined();
  });
});

describe("through the outbox", () => {
  it("queues the alert and delivers it", async () => {
    await device();
    const o = await order();
    await enqueuePush(orderAlertKey(o._id.toString()));
    expect(await OutboxJobModel.countDocuments({ kind: "push.send", status: "PENDING" })).toBe(1);

    const r = await deliverOutbox();
    expect(r.done).toBe(1);
    expect(push.sendNotification).toHaveBeenCalledTimes(1);
    expect(await OutboxJobModel.countDocuments({ kind: "push.send", status: "DONE" })).toBe(1);
  });

  it("queues nothing while push isn't set up", async () => {
    delete process.env.VAPID_PUBLIC_KEY;
    await enqueuePush(orderAlertKey(new Types.ObjectId().toString()));
    expect(await OutboxJobModel.countDocuments()).toBe(0);
  });
});

describe("Settings → Order alerts", () => {
  it("lists devices oldest first, marking ones made with other keys", async () => {
    await device({ device: "Chrome on Android" });
    await device({ device: "Edge on Windows", serverKey: "BOld" });
    const rows = await listPushDevices();
    expect(rows.map((r) => [r.device, r.otherKeys])).toEqual([
      ["Chrome on Android", false],
      ["Edge on Windows", true],
    ]);
  });

  it("a test alert reports what happened", async () => {
    delete process.env.VAPID_PUBLIC_KEY;
    expect(await sendTestPush()).toEqual({ status: "off" });

    process.env.VAPID_PUBLIC_KEY = KEY;
    expect(await sendTestPush()).toEqual({ status: "none" });

    await device();
    expect(await sendTestPush()).toEqual({ status: "sent", sent: 1, removed: 0, failed: 0 });
    expect(sent().message).toMatchObject({ title: "Test alert", href: "/admin/orders" });
  });
});
