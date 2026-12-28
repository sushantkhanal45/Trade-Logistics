// Outbox: work for outside services (Google Sheets, email, push alerts), recorded in the same
// transaction as the change that causes it, then delivered and retried by lib/outbox.
import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

export const OUTBOX_KINDS = ["sheet.sync", "email.send", "push.send"] as const;
export const OUTBOX_STATUSES = ["PENDING", "DONE", "FAILED"] as const;

export type OutboxKind = (typeof OUTBOX_KINDS)[number];

const outboxJobSchema = new Schema(
  {
    kind: { type: String, enum: OUTBOX_KINDS, required: true },
    /** What the job is about, e.g. "Order:6650…". There is at most one pending job per kind and key. */
    key: { type: String, required: true },
    status: { type: String, enum: OUTBOX_STATUSES, default: "PENDING" },
    /**
     * Bumped each time the job is requested again while still pending. A run only marks
     * the job done if this hasn't moved, so a change made during a run is never lost.
     */
    version: { type: Number, default: 0 },
    attempts: { type: Number, default: 0 },
    runAfter: { type: Date, default: Date.now },
    lastError: String,
    /**
     * Data that exists only when the job is queued (the buyer's order-link token for the
     * confirmation email), sealed with lib/secret-box and removed once the job is done.
     */
    payload: String,
    doneAt: Date,
  },
  { timestamps: true },
);
outboxJobSchema.index({ kind: 1, key: 1 }, { unique: true, partialFilterExpression: { status: "PENDING" } });
outboxJobSchema.index({ status: 1, runAfter: 1 });
// Finished jobs are only useful for a while; MongoDB removes them after 30 days.
outboxJobSchema.index({ doneAt: 1 }, { expireAfterSeconds: 30 * 24 * 3600, partialFilterExpression: { status: "DONE" } });

/** A lease, so only one process delivers jobs at a time (Sheets rows must not be appended twice). */
const outboxLockSchema = new Schema({
  _id: { type: String, required: true },
  until: { type: Date, required: true },
});

export type OutboxJob = InferSchemaType<typeof outboxJobSchema>;

export const OutboxJobModel = (models.OutboxJob as Model<OutboxJob>) ?? model("OutboxJob", outboxJobSchema);
export const OutboxLockModel =
  (models.OutboxLock as Model<{ _id: string; until: Date }>) ?? model("OutboxLock", outboxLockSchema);
