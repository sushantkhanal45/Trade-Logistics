/**
 * Changing the payment QR or account details needs the admin password again, checked
 * against a real (in-memory) MongoDB. Wrong passwords count towards the same lockout as
 * sign-in. The session is stubbed: the admin below is "signed in".
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose, { Types } from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

const ADMIN = { id: new Types.ObjectId().toString(), name: "Test Owner", email: "owner@test.local" };
const PASSWORD = "correct horse battery";

vi.mock("@/lib/auth/dal", () => ({ requireAdmin: async () => ADMIN, getCurrentAdmin: async () => ADMIN }));
vi.mock("@/lib/auth/session", () => ({ createSession: vi.fn(), deleteSession: vi.fn() }));
vi.mock("next/cache", () => ({ updateTag: vi.fn(), revalidatePath: vi.fn(), cacheTag: vi.fn(), cacheLife: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));

const { savePaymentQr } = await import("@/actions/admin/settings");
const { login } = await import("@/actions/admin/auth");
const { hashPassword } = await import("@/lib/auth/password");
const { MAX_FAILURES } = await import("@/lib/auth/attempts");
const { getPaymentQrSetting } = await import("@/lib/order");
const { AdminUserModel, AuditLogModel, LoginAttemptModel } = await import("@/models");

/** Just enough of a PNG for the server's type check, which reads the first bytes. */
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);

function form(fields: Record<string, string | File>) {
  const data = new FormData();
  data.set("bankName", "Nabil Bank");
  data.set("accountName", "Pawan International Trade and Logistics");
  data.set("accountNumber", "0123456789");
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}
const qrFile = () => new File([PNG], "qr.png", { type: "image/png" });
const save = (fields: Record<string, string | File>) => savePaymentQr({ status: "idle" }, form(fields));

let replSet: MongoMemoryReplSet;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  process.env.MONGODB_URI = replSet.getUri("pitl_unit");
  const { connectDb } = await import("@/lib/db");
  await connectDb();
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet?.stop();
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await AdminUserModel.create({ _id: ADMIN.id, email: ADMIN.email, name: ADMIN.name, passwordHash: await hashPassword(PASSWORD) });
});

describe("savePaymentQr asks for the password again", () => {
  it("refuses a save without a password and stores nothing", async () => {
    expect(await save({ qr: qrFile() })).toEqual({ status: "invalid", field: "password", message: "Enter your password to save." });
    expect(await getPaymentQrSetting()).toEqual({});
    expect(await LoginAttemptModel.countDocuments()).toBe(0);
  });

  it("refuses a wrong password, counts it, and leaves the QR as it was", async () => {
    expect(await save({ qr: qrFile(), password: "guess" })).toEqual({
      status: "invalid",
      field: "password",
      message: "That password isn't right.",
    });
    expect(await getPaymentQrSetting()).toEqual({});
    expect(await LoginAttemptModel.countDocuments({ email: ADMIN.email })).toBe(1);
    expect(await AuditLogModel.countDocuments()).toBe(0);
  });

  it("saves with the right password and clears earlier wrong tries", async () => {
    await save({ password: "guess" });
    const result = await save({ qr: qrFile(), password: PASSWORD });
    expect(result.status).toBe("saved");

    const stored = await getPaymentQrSetting();
    expect(stored.image?.mime).toBe("image/png");
    expect(stored.accountNumber).toBe("0123456789");
    expect(await LoginAttemptModel.countDocuments()).toBe(0);
    const log = await AuditLogModel.findOne({ action: "settings.payment-qr" }).lean();
    expect(log?.data).toMatchObject({ image: "replaced" });
  });

  it("needs the password to remove the QR too", async () => {
    await save({ qr: qrFile(), password: PASSWORD });
    expect((await save({ removeQr: "on", password: "guess" })).status).toBe("invalid");
    expect((await getPaymentQrSetting()).image).toBeDefined();

    expect((await save({ removeQr: "on", password: PASSWORD })).status).toBe("saved");
    expect((await getPaymentQrSetting()).image).toBeUndefined();
  });

  it(`locks after ${MAX_FAILURES} wrong tries, here and at sign-in`, async () => {
    for (let i = 0; i < MAX_FAILURES; i++) await save({ password: `guess ${i}` });

    expect(await save({ qr: qrFile(), password: PASSWORD })).toEqual({
      status: "invalid",
      field: "password",
      message: "Too many wrong passwords. Wait 15 minutes, then try again.",
    });
    expect(await getPaymentQrSetting()).toEqual({});

    const signIn = new FormData();
    signIn.set("email", ADMIN.email);
    signIn.set("password", PASSWORD);
    expect(await login({}, signIn)).toEqual({ error: "locked", email: ADMIN.email });
  });

  it("checks the form before the password, so a typo there costs no try", async () => {
    const result = await save({ accountNumber: "x".repeat(41), password: "guess" });
    expect(result).toMatchObject({ status: "invalid", field: "accountNumber" });
    expect(await LoginAttemptModel.countDocuments()).toBe(0);
  });
});
