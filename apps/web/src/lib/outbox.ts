import "server-only";
import { Types, type ClientSession } from "mongoose";
import { connectDb } from "./db";
import { emailConfigured, sendEmail } from "./email/resend";
import { buildEmail, isEmailTemplate, type BuyerOrderPayload, type EmailTemplate } from "./email/messages";
import { open, seal, secretBoxConfigured } from "./secret-box";
import { sheetsConfigured, upsertSheetRow } from "./google/sheets";
import { deliverPushJob, pushConfigured } from "./push";
import { markSynced, sheetRecord, type SheetEntity } from "./sheets/records";
import { OutboxJobModel, OutboxLockModel, type OutboxJob, type OutboxKind } from "@/models";

/*
 * Outbox (FR-17's retry queue). A change that has to reach an outside service records a
 * job in the same transaction, so the two can't disagree: if the order is saved, so is
 * the job. deliverOutbox() then does the work and retries with backoff while the service
 * is down. The buyer's request never waits for Google.
 *
 * Delivery runs after each request that adds a job (see `after` in the actions), and
 * from /api/cron/outbox for retries.
 */

const MAX_ATTEMPTS = 12;
const LEASE_MS = 60_000;
/** Stop starting new jobs after this, so a run fits in a serverless time limit. */
const RUN_BUDGET_MS = 25_000;

/** 1, 2, 4 … minutes, at most 6 hours. Twelve attempts span about a day and a half. */
const backoff = (attempts: number) => Math.min(2 ** (attempts - 1), 360) * 60_000;

/** Asks for the record's sheet row to be written (or rewritten) with its current data. */
export async function enqueueSheetSync(entity: SheetEntity, id: string, session?: ClientSession): Promise<void> {
  await enqueue("sheet.sync", `${entity}:${id}`, session);
}

/**
 * Queues one email (FR-10). Call it once per message, inside the transaction that saves the
 * record. The key gets a unique suffix, so two emails about the same record (two payment
 * submissions, say) are never merged into one; it is also Resend's idempotency key.
 * Buyer updates (invoice, payment not found, total confirmed) read the buyer's link from the
 * order when sent, so they need no payload.
 *
 * While email is not set up, nothing is queued: the jobs could never run, and sending a
 * backlog of old order emails on the day email is switched on would only confuse buyers.
 */
export async function enqueueEmail(template: Exclude<EmailTemplate, "buyer.order">, id: string, session?: ClientSession): Promise<void> {
  if (!emailConfigured()) return;
  await enqueue("email.send", `${template}:${id}:${new Types.ObjectId()}`, session);
}

/**
 * Queues the buyer's order confirmation. The private link's token is sealed into the job,
 * because the order keeps only its hash. Without OUTBOX_SECRET it can't be sealed, so no
 * confirmation is queued (the buyer still has the link on screen and on WhatsApp). Nothing
 * is queued while email is not set up either, as for enqueueEmail.
 */
export async function enqueueBuyerConfirmation(orderId: string, token: string, session?: ClientSession): Promise<void> {
  if (!emailConfigured()) return;
  if (!secretBoxConfigured()) {
    console.warn("OUTBOX_SECRET is not set: no order confirmation email queued.");
    return;
  }
  const payload: BuyerOrderPayload = { token };
  await enqueue("email.send", `buyer.order:${orderId}:${new Types.ObjectId()}`, session, seal(payload));
}

/**
 * Queues an order alert to the owner's devices (lib/push.ts). `alertKey` is the alert's key
 * from lib/admin/alert-text ("order:<id>", "payment:<id>:<time>"). Call it inside the
 * transaction that saves the order, before the other jobs, so it goes out first. Nothing is
 * queued while push is not set up: no device could have subscribed.
 */
export async function enqueuePush(alertKey: string, session?: ClientSession): Promise<void> {
  if (!pushConfigured()) return;
  await enqueue("push.send", alertKey, session);
}

const isDuplicateKey = (err: unknown) =>
  typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;

async function enqueue(kind: OutboxKind, key: string, session?: ClientSession, payload?: string): Promise<void> {
  // One pending job per key: a second request for the same record just bumps the version.
  const write = () =>
    OutboxJobModel.updateOne(
      { kind, key, status: "PENDING" },
      // The payload is set only on insert: asking again can't replace it.
      { $inc: { version: 1 }, $set: { runAfter: new Date() }, $setOnInsert: { attempts: 0, ...(payload && { payload }) } },
      { upsert: true, session },
    );
  try {
    await write();
  } catch (err) {
    // Two requests inserted the same job at once; the loser now finds it and updates it.
    // (Inside a transaction MongoDB reports this as a write conflict and the whole
    // transaction is retried instead.)
    if (session || !isDuplicateKey(err)) throw err;
    await write();
  }
}

async function run(job: Pick<OutboxJob, "kind" | "key" | "payload">): Promise<void> {
  const { kind, key } = job;
  switch (kind) {
    case "sheet.sync": {
      const [entity, id] = key.split(":") as [SheetEntity, string];
      const record = await sheetRecord(entity, id);
      if (!record) return; // deleted since; nothing to write
      await upsertSheetRow(record.tab, record.refNo, record.headers, record.row);
      await markSynced(entity, id);
      return;
    }
    case "email.send": {
      const [template, id] = key.split(":");
      if (!isEmailTemplate(template)) throw new Error(`Unknown email template "${template}".`);
      const payload = template === "buyer.order" ? open<BuyerOrderPayload>(job.payload) : null;
      const message = await buildEmail(template, id, payload);
      if (!message) {
        // Record deleted, no buyer address, or a payload sealed with an old OUTBOX_SECRET.
        // Nothing can be sent, and retrying would not change that.
        console.warn(`outbox ${key}: nothing to send, skipped`);
        return;
      }
      await sendEmail(message, key);
      return;
    }
    case "push.send":
      await deliverPushJob(key);
      return;
  }
}

/** Whether a kind of job can run now; jobs for services without keys wait, unharmed. */
const ready: Record<OutboxKind, () => boolean> = {
  "sheet.sync": sheetsConfigured,
  "email.send": emailConfigured,
  "push.send": pushConfigured,
};

/** Takes the lease, or returns false if another process holds it. */
async function acquireLease(): Promise<boolean> {
  const now = new Date();
  try {
    await OutboxLockModel.updateOne(
      { _id: "outbox", until: { $lt: now } },
      { $set: { until: new Date(now.getTime() + LEASE_MS) } },
      { upsert: true },
    );
    return true;
  } catch (err) {
    // The upsert collides with the existing, still-held lock document.
    if (isDuplicateKey(err)) return false;
    throw err;
  }
}

const releaseLease = () => OutboxLockModel.updateOne({ _id: "outbox" }, { $set: { until: new Date(0) } });

/**
 * Delivers due jobs, oldest first, one at a time. Safe to call from anywhere and as often
 * as wanted: if a delivery is already running it returns at once. Never throws.
 */
export async function deliverOutbox(): Promise<{ done: number; failed: number; skipped: boolean }> {
  const result = { done: 0, failed: 0, skipped: false };
  const kinds = (Object.keys(ready) as OutboxKind[]).filter((k) => ready[k]());
  if (kinds.length === 0) return { ...result, skipped: true };

  try {
    await connectDb();
    if (!(await acquireLease())) return { ...result, skipped: true };
    const started = Date.now();
    try {
      while (Date.now() - started < RUN_BUDGET_MS) {
        const job = await OutboxJobModel.findOne({ status: "PENDING", kind: { $in: kinds }, runAfter: { $lte: new Date() } })
          .sort({ runAfter: 1 })
          .lean();
        if (!job) break;

        try {
          await run(job);
          // Done only if nobody asked again meanwhile; otherwise it runs once more.
          const res = await OutboxJobModel.updateOne(
            { _id: job._id, version: job.version },
            // The payload (a sealed order-link token) is not kept once the email is sent.
            { $set: { status: "DONE", doneAt: new Date() }, $unset: { lastError: 1, payload: 1 } },
          );
          if (res.modifiedCount === 1) result.done++;
        } catch (err) {
          const attempts = job.attempts + 1;
          const failed = attempts >= MAX_ATTEMPTS;
          await OutboxJobModel.updateOne(
            { _id: job._id },
            {
              $set: {
                attempts,
                lastError: err instanceof Error ? err.message.slice(0, 500) : String(err),
                runAfter: new Date(Date.now() + backoff(attempts)),
                ...(failed && { status: "FAILED" }),
              },
            },
          );
          if (failed) result.failed++;
          console.error(`outbox ${job.kind} ${job.key} failed (attempt ${attempts})`, err);
        }
        await OutboxLockModel.updateOne({ _id: "outbox" }, { $set: { until: new Date(Date.now() + LEASE_MS) } });
      }
    } finally {
      await releaseLease();
    }
  } catch (err) {
    console.error("outbox delivery stopped", err);
  }
  return result;
}

/** For the admin: how many jobs of a kind are waiting, and how many gave up. */
export async function outboxHealth(
  kind: OutboxKind = "sheet.sync",
): Promise<{ configured: boolean; waiting: number; failed: number; lastError: string | null }> {
  await connectDb();
  const [waiting, failed, last] = await Promise.all([
    OutboxJobModel.countDocuments({ kind, status: "PENDING" }),
    OutboxJobModel.countDocuments({ kind, status: "FAILED" }),
    OutboxJobModel.findOne({ kind, status: { $in: ["PENDING", "FAILED"] }, lastError: { $exists: true } })
      .sort({ updatedAt: -1 })
      .select("lastError")
      .lean(),
  ]);
  return { configured: ready[kind](), waiting, failed, lastError: last?.lastError ?? null };
}

/** Puts failed jobs back in the queue (admin "Try again"). */
export async function retryFailed(): Promise<number> {
  await connectDb();
  const failed = await OutboxJobModel.find({ status: "FAILED" }).select("kind key").lean();
  let n = 0;
  for (const job of failed) {
    // A newer pending job for the same record already covers it.
    if (await OutboxJobModel.exists({ kind: job.kind, key: job.key, status: "PENDING" })) {
      await OutboxJobModel.deleteOne({ _id: job._id });
      continue;
    }
    await OutboxJobModel.updateOne({ _id: job._id }, { $set: { status: "PENDING", attempts: 0, runAfter: new Date() } });
    n++;
  }
  return n;
}
