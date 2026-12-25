// Admin users, settings, numbering, audit log.
import { INQUIRY_KEEP_DAYS } from "./enums";
import { Schema, model, models, type ClientSession, type InferSchemaType, type Model } from "mongoose";

const adminUserSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true },
    passwordHash: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

/**
 * Server-side admin sessions. The cookie holds a random token; only its SHA-256 hash is
 * stored, so a database leak does not leak live sessions. Deleting a document signs that
 * device out; MongoDB's TTL monitor removes expired ones.
 */
const adminSessionSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    adminId: { type: Schema.Types.ObjectId, ref: "AdminUser", required: true, index: true },
    expiresAt: { type: Date, required: true },
    userAgent: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
adminSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/** Failed sign-ins per email, for lockout. Each document expires on its own. */
const loginAttemptSchema = new Schema({
  email: { type: String, required: true, index: true },
  at: { type: Date, default: Date.now, expires: 60 * 60 },
});

/** Key/value settings: QR image URL, bank details, contact info, delivery rules. */
const settingSchema = new Schema(
  {
    _id: { type: String, required: true }, // the setting key
    value: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: { createdAt: false, updatedAt: true } },
);

/** One document per number series, e.g. "INV-2083-09". */
const counterSchema = new Schema({
  _id: { type: String, required: true },
  value: { type: Number, default: 0 },
});

const auditLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "AdminUser" },
    action: { type: String, required: true },
    entity: { type: String, required: true },
    entityId: { type: String, required: true },
    data: Schema.Types.Mixed,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
auditLogSchema.index({ entity: 1, entityId: 1 });
// Notes about an enquiry go too: by the time one is this old, its enquiry has been deleted.
auditLogSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: INQUIRY_KEEP_DAYS * 24 * 3600, partialFilterExpression: { entity: "Inquiry" } },
);

export type AdminUser = InferSchemaType<typeof adminUserSchema>;
export type AdminSession = InferSchemaType<typeof adminSessionSchema>;
export type LoginAttempt = InferSchemaType<typeof loginAttemptSchema>;
export type Setting = InferSchemaType<typeof settingSchema>;
export type Counter = InferSchemaType<typeof counterSchema>;
export type AuditLog = InferSchemaType<typeof auditLogSchema>;

export const AdminUserModel =
  (models.AdminUser as Model<AdminUser>) ?? model("AdminUser", adminUserSchema);
export const AdminSessionModel =
  (models.AdminSession as Model<AdminSession>) ?? model("AdminSession", adminSessionSchema);
export const LoginAttemptModel =
  (models.LoginAttempt as Model<LoginAttempt>) ?? model("LoginAttempt", loginAttemptSchema);
export const SettingModel = (models.Setting as Model<Setting>) ?? model("Setting", settingSchema);
export const CounterModel = (models.Counter as Model<Counter>) ?? model("Counter", counterSchema);
export const AuditLogModel = (models.AuditLog as Model<AuditLog>) ?? model("AuditLog", auditLogSchema);

/**
 * Returns the next number in a series. Atomic on its own; for gap-free invoice
 * numbers, pass the session of the transaction that also creates the invoice,
 * so an aborted invoice rolls the counter back too.
 */
export async function nextSequence(key: string, session?: ClientSession): Promise<number> {
  const doc = await CounterModel.findOneAndUpdate(
    { _id: key },
    { $inc: { value: 1 } },
    { upsert: true, returnDocument: "after", session },
  );
  return doc.value;
}
