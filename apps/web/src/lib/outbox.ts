import "server-only";
import type { ClientSession } from "mongoose";
import { connectDb } from "./db";
import { forgetTab, ensureTab, sheetsConfigured, SheetsError, upsertRow } from "./google/sheets";
import { markSynced, sheetRecord, SHEET_HEADERS, type SheetEntity } from "./sheets/records";
import { OutboxJobModel, OutboxLockModel, type OutboxKind } from "@/models";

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

const isDuplicateKey = (err: unknown) =>
  typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;

async function enqueue(kind: OutboxKind, key: string, session?: ClientSession): Promise<void> {
  // One pending job per key: a second request for the same record just bumps the version.
  const write = () =>
    OutboxJobModel.updateOne(
      { kind, key, status: "PENDING" },
      { $inc: { version: 1 }, $set: { runAfter: new Date() }, $setOnInsert: { attempts: 0 } },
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

async function run(kind: OutboxKind, key: string): Promise<void> {
  switch (kind) {
    case "sheet.sync": {
      const [entity, id] = key.split(":") as [SheetEntity, string];
      const record = await sheetRecord(entity, id);
      if (!record) return; // deleted since; nothing to write
      try {
        await ensureTab(record.tab, SHEET_HEADERS);
        await upsertRow(record.tab, record.refNo, record.row);
      } catch (err) {
        // A tab deleted by hand: forget it so the retry recreates it.
        if (err instanceof SheetsError && err.status === 400) forgetTab(record.tab);
        throw err;
      }
      await markSynced(entity, id);
      return;
    }
  }
}

/** Whether a kind of job can run now; jobs for services without keys wait, unharmed. */
const ready: Record<OutboxKind, () => boolean> = {
  "sheet.sync": sheetsConfigured,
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
          await run(job.kind, job.key);
          // Done only if nobody asked again meanwhile; otherwise it runs once more.
          const res = await OutboxJobModel.updateOne(
            { _id: job._id, version: job.version },
            { $set: { status: "DONE", doneAt: new Date() }, $unset: { lastError: 1 } },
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

/** For the admin: how many records are waiting for the sheet, and how many gave up. */
export async function outboxHealth(): Promise<{ configured: boolean; waiting: number; failed: number; lastError: string | null }> {
  await connectDb();
  const [waiting, failed, last] = await Promise.all([
    OutboxJobModel.countDocuments({ kind: "sheet.sync", status: "PENDING" }),
    OutboxJobModel.countDocuments({ kind: "sheet.sync", status: "FAILED" }),
    OutboxJobModel.findOne({ kind: "sheet.sync", status: { $in: ["PENDING", "FAILED"] }, lastError: { $exists: true } })
      .sort({ updatedAt: -1 })
      .select("lastError")
      .lean(),
  ]);
  return { configured: sheetsConfigured(), waiting, failed, lastError: last?.lastError ?? null };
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
