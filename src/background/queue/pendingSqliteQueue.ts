/**
 * pendingSqliteQueue.ts
 * Holds browsing-log records that failed to insert into SQLite (e.g. the
 * offscreen document was unreachable) so they aren't silently lost. Queued
 * records are retried on the next flush (Service Worker startup) instead
 * of being dropped (M14).
 */

import { LogType } from '../../utils/logger/types.js';
import { addLog } from '../../utils/logger/core.js';
import type { BrowsingLogRecord } from '../../utils/sqlite-types.js';
import { PENDING_MAX_TTL_MS } from '../../utils/pendingStorage.js';
import { PersistentRetryQueue, ChromeStorageAdapter } from './persistentRetryQueue.js';
import type { QueueStorageAdapter } from './queueStorageAdapter.js';
import { measureFlush } from './pendingChromeStorageQueue.js';

export { chunkArray } from './persistentRetryQueue.js';

export const PENDING_SQLITE_RECORDS_KEY = 'pending_sqlite_records';

/** Hard cap so a prolonged SQLite outage can't grow this list unbounded. */
const MAX_PENDING_RECORDS = 500;

interface SqliteClientLike {
  mutate: (op: { type: 'insertBatch'; records: BrowsingLogRecord[] }) => Promise<{
    success: true;
    data: { count: number };
  } | {
    success: false;
    error: { kind: string; message: string; retriable: boolean };
  }>;
}

/** Number of records to insert in a single offscreen round-trip. */
const BATCH_SIZE = 50;

/** Maximum number of retries before a pending record is dropped. */
const MAX_RETRY_COUNT = 5;

/** Time-to-live for pending records — the same 24h pending-entry lifetime the
 * pending_pages clamp (pendingStorage.PENDING_MAX_TTL_MS) enforces, by one
 * shared constant so the two recovery buffers never drift apart (PBI 04). */
const TTL_MS = PENDING_MAX_TTL_MS;

/**
 * Internal type: BrowsingLogRecord enriched with retry metadata.
 * Enqueued as this type; unwrapped to plain BrowsingLogRecord before SQLite insert.
 */
type QueuedRecord = BrowsingLogRecord & { createdAt: number; retryCount: number };

/**
 * Create a pending SQLite-record queue over the given adapter.
 * Production passes ChromeStorageAdapter; tests inject InMemoryAdapter.
 */
export function createPendingSqliteQueue(adapter: QueueStorageAdapter) {
  const queue = new PersistentRetryQueue<QueuedRecord>(adapter, {
    storageKey: PENDING_SQLITE_RECORDS_KEY,
    maxSize: MAX_PENDING_RECORDS,
    logLabel: 'pendingSqliteQueue',
    maxRetryCount: MAX_RETRY_COUNT,
    ttlMs: TTL_MS,
  });

  return {
    /**
     * Queue a record that failed to insert into SQLite. Best-effort: a queue
     * write failure is logged but not thrown, so it never masks the original
     * insert failure.
     *
     * @returns true when durably queued; false when dropped or persistence failed.
     */
    async enqueuePendingRecord(record: BrowsingLogRecord): Promise<boolean> {
      const queued: QueuedRecord = {
        ...record,
        createdAt: Date.now(),
        retryCount: 0,
      };
      return queue.enqueue(queued);
    },

    /**
     * Retry every queued record in chunks. Records from chunks that succeed
     * are removed from the queue; records from chunks that fail stay queued
     * for the next flush. Records dropped as a terminal failure (over-retry
     * or TTL-expired) are logged so the loss is visible — there is no fallback
     * owner below this queue.
     */
    async flushPendingRecords(sqliteClient: SqliteClientLike): Promise<void> {
      await flushWithQueue(queue, sqliteClient);
    },
  };
}

/**
 * Module-level facade over the container-owned queue. The composition root
 * injects its `pendingSqliteQueue` singleton once via onReady, before first
 * use, so layer-crossing callers (alarm paths that cannot take DI) reach the
 * same instance the container manages — without this wiring the facade
 * would lazily build a SECOND queue over the same storage key with its own
 * lock chain (lost-update shape). The lazy default below is the
 * standalone/test fallback only (ADR 2026-09-17 conditions: cross-layer
 * callers, once-at-startup injection, correct default). Tests swap in an
 * InMemoryAdapter via setPendingSqliteQueue.
 * Queue contents are durable in chrome.storage.local through the adapter;
 * this module reference is an SW-lifetime cache only — losing it on restart
 * is safe because the next wake re-injects (composition root) or rebuilds
 * lazily over the same key.
 * See dev-docs/ADR/2026-09-17-module-singleton-policy.md.
 */
let activeQueue: ReturnType<typeof createPendingSqliteQueue> | undefined;

function getActiveQueue(): ReturnType<typeof createPendingSqliteQueue> {
  if (!activeQueue) {
    activeQueue = createPendingSqliteQueue(new ChromeStorageAdapter());
  }
  return activeQueue;
}

/**
 * Inject the queue used by enqueuePendingRecord/flushPendingRecords. The
 * composition root wires this once via the manifest's onReady
 * (compositionManifest.pendingSqliteQueue); tests call it with a queue built
 * from InMemoryAdapter to avoid touching chrome.storage.
 */
export function setPendingSqliteQueue(queue: ReturnType<typeof createPendingSqliteQueue>): void {
  activeQueue = queue;
}

/**
 * Test alias for setPendingSqliteQueue (same injection seam, BDD-facing name).
 */
export function setQueueForTesting(queue: ReturnType<typeof createPendingSqliteQueue>): void {
  setPendingSqliteQueue(queue);
}

/**
 * Queue a record that failed to insert into SQLite. Best-effort: a queue
 * write failure is logged but not thrown, so it never masks the original
 * insert failure.
 *
 * @returns true when durably queued; false when dropped or persistence failed.
 */
export async function enqueuePendingRecord(record: BrowsingLogRecord): Promise<boolean> {
  return getActiveQueue().enqueuePendingRecord(record);
}

async function flushWithQueue(
  queue: PersistentRetryQueue<QueuedRecord>,
  sqliteClient: SqliteClientLike,
): Promise<void> {
  // Shared measurement shape with pendingChromeStorageQueue (PBI 2026-10-05-23):
  // the pre-flush count comes from a load whose failure is distinguishable
  // from "empty" (re-reading storage after the flush let items enqueued
  // mid-flush turn the recovered count negative or over-counted).
  await measureFlush('pendingSqliteQueue', () => queue.load(), () => queue.flushBatch(async (items: QueuedRecord[]) => {
    // Unwrap metadata before passing to SQLite
    const records = items.map(({ createdAt: _c, retryCount: _r, ...rest }) => rest as BrowsingLogRecord);
    try {
      const result = await sqliteClient.mutate({ type: 'insertBatch', records });
      if (result.success) {
        return items.map(() => true);
      }
      return items.map(() => false);
    } catch {
      return items.map(() => false);
    }
  }, BATCH_SIZE, async (record, reason) => {
    addLog(LogType.WARN, 'pendingSqliteQueue: record dropped after terminal failure', {
      url: record.url,
      reason,
    });
  }));
}

/**
 * Retry every queued record in chunks. Records from chunks that succeed
 * are removed from the queue; records from chunks that fail stay queued
 * for the next flush. Records dropped as a terminal failure (over-retry
 * or TTL-expired) are logged so the loss is visible — there is no fallback
 * owner below this queue.
 */
export async function flushPendingRecords(sqliteClient: SqliteClientLike): Promise<void> {
  return getActiveQueue().flushPendingRecords(sqliteClient);
}
