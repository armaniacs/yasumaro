/**
 * pendingChromeStorageQueue.ts
 * Holds chrome.storage.local writes that failed (e.g. quota exceeded,
 * transient storage error) so they aren't silently lost. Queued writes are
 * retried on the next flush (Service Worker startup / offline-network-retry
 * alarm) instead of being dropped (PBI-13 legacy dual-write path).
 */

import { LogType } from '../../utils/logger/types.js';
import { addLog } from '../../utils/logger/core.js';
import { errorMessage } from '../../utils/errorUtils.js';
import { PersistentRetryQueue, ChromeStorageAdapter } from './persistentRetryQueue.js';
import type { QueueStorageAdapter } from './queueStorageAdapter.js';
import {
  MAX_PATCH_PAYLOAD_BYTES,
  MAX_PENDING_WRITES,
  coalesceMetadataPatch,
  isMetadataPatchWrite,
} from './pendingPatchPolicy.js';
import type { SavedUrlEntryMetadataPatch } from '../../utils/storage/savedUrlRepository.js';

export const PENDING_CHROME_STORAGE_KEY = 'pending_chrome_storage_writes';

/**
 * Success-log action per queue label. The noun stays caller-specific so the
 * logged wording is byte-identical to the pre-extraction messages; only the
 * pre-flush measurement sequence is shared (PBI 2026-10-05-23).
 */
const FLUSH_SUCCESS_ACTIONS: Record<string, string> = {
  pendingChromeStorageQueue: 'flushed queued writes',
  pendingSqliteQueue: 'flushed queued records',
};

/**
 * Shared pre-flush measurement: load whose failure is distinguishable from
 * "empty" → empty check → flush → recovered log.
 *
 * PBI 2026-09-12-20: measure inside the flush, not from a pre-flush
 * snapshot. `flush` reloads the queue under the lock, so items enqueued
 * mid-flush made `writes.length - stillPending.length` go negative.
 */
export async function measureFlush<T>(
  label: string,
  load: () => Promise<T[]>,
  flush: () => Promise<T[]>,
): Promise<void> {
  let before: T[];
  try {
    before = await load();
  } catch (error) {
    // A failed load must not be mistaken for an empty queue; the persisted
    // snapshot stays intact and the next flush cycle retries it.
    addLog(LogType.ERROR, `${label}: failed to load queue for flush`, {
      error: errorMessage(error),
    });
    return;
  }
  if (before.length === 0) return;

  const stillPending = await flush();

  const recovered = before.length - stillPending.length;
  if (recovered > 0) {
    const action = FLUSH_SUCCESS_ACTIONS[label] ?? 'flushed queued items';
    addLog(LogType.INFO, `${label}: ${action}`, {
      recovered,
      remaining: stillPending.length,
    });
  }
}

/**
 * Legacy payload: a raw chrome.storage write that failed. Kept so payloads
 * already queued by older versions are still understood by the retry handler.
 */
export interface PendingChromeStorageWrite {
  key: string;
  value: unknown;
  id?: number;
}

/**
 * Metadata-patch payload: replays a failed saveSavedUrlEntryMetadata call.
 * Discriminated from the legacy payload by `type: 'metadataPatch'` so the
 * retry handler can route each shape without guessing.
 */
export interface PendingMetadataPatchWrite {
  type: 'metadataPatch';
  key: 'savedUrlsWithTimestamps';
  url: string;
  patch: SavedUrlEntryMetadataPatch;
  refreshTimestamp?: boolean;
  timestamp?: number;
  mergeTags?: boolean;
  id?: number;
  createdAt: number;
  retryCount: number;
  contentOmitted?: boolean;
  tagsOmitted?: boolean;
}

export type QueuedChromeStorageWrite = PendingChromeStorageWrite | PendingMetadataPatchWrite;

/**
 * Create a pending write queue with the given adapter.
 * The default export uses ChromeStorageAdapter; tests can inject InMemoryAdapter.
 */
export function createPendingWriteQueue(adapter: QueueStorageAdapter) {
  const queue = new PersistentRetryQueue<QueuedChromeStorageWrite>(adapter, {
    storageKey: PENDING_CHROME_STORAGE_KEY,
    maxSize: MAX_PENDING_WRITES,
    logLabel: 'pendingChromeStorageQueue',
    maxPayloadBytes: MAX_PATCH_PAYLOAD_BYTES,
    maxRetryCount: 5,
    ttlMs: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  return {
    async enqueuePendingWrite(write: QueuedChromeStorageWrite): Promise<boolean> {
      // Metadata patches coalesce by URL inside the queue lock (mutate) —
      // never as a load()/save() pair, which races flush by construction
      // (VULN-056). Plain writes keep the capped enqueue path.
      if (isMetadataPatchWrite(write)) {
        return queue.mutate((writes) => coalesceMetadataPatch(writes, write));
      }
      return queue.enqueue(write);
    },

    async flushPendingWrites(
      retryFn: (write: QueuedChromeStorageWrite) => Promise<boolean>
    ): Promise<void> {
      await measureFlush('pendingChromeStorageQueue', () => queue.load(), () => queue.flush(retryFn));
    },
  };
}

/**
 * Module-level facade over the container-owned queue. The composition root
 * injects its `pendingWriteQueue` singleton once via onReady, before first
 * use, so layer-crossing callers (utils/alarm paths that cannot take DI)
 * reach the same instance the container manages — without this wiring the
 * facade would lazily build a SECOND queue over the same storage key with
 * its own lock chain (lost-update shape). The lazy default below is the
 * standalone/test fallback only (ADR 2026-09-17 conditions: cross-layer
 * callers, once-at-startup injection, correct default). Tests swap in an
 * InMemoryAdapter via setPendingWriteQueue.
 * Queue contents are durable in chrome.storage.local through the adapter;
 * this module reference is an SW-lifetime cache only — losing it on restart
 * is safe because the next wake re-injects (composition root) or rebuilds
 * lazily over the same key.
 * See dev-docs/ADR/2026-09-17-module-singleton-policy.md.
 */
let activeQueue: ReturnType<typeof createPendingWriteQueue> | undefined;

function getActiveQueue(): ReturnType<typeof createPendingWriteQueue> {
  if (!activeQueue) {
    activeQueue = createPendingWriteQueue(new ChromeStorageAdapter());
  }
  return activeQueue;
}

/**
 * Inject the queue used by enqueuePendingWrite/flushPendingWrites. The
 * composition root wires this once via the manifest's onReady
 * (compositionManifest.pendingWriteQueue); tests call it with a queue built
 * from InMemoryAdapter to avoid touching chrome.storage.
 */
export function setPendingWriteQueue(queue: ReturnType<typeof createPendingWriteQueue>): void {
  activeQueue = queue;
}

/**
 * Queue a chrome.storage.local write that failed. Best-effort: a queue
 * write failure is logged and reported via the returned false, so it never
 * masks or replaces the original write failure.
 *
 * Metadata patches are coalesced by URL: when an existing patch for the
 * same URL is already queued, the two patches are merged (latest timestamp
 * wins, tags are combined when mergeTags is enabled) instead of appending
 * a duplicate entry.
 */
export function enqueuePendingWrite(write: QueuedChromeStorageWrite): Promise<boolean> {
  return getActiveQueue().enqueuePendingWrite(write);
}

/**
 * Retry every queued write. Writes that succeed are removed from the
 * queue; writes that fail stay queued for the next flush.
 * @param retryFn - Performs the actual retry; returns true on success.
 */
export function flushPendingWrites(
  retryFn: (write: QueuedChromeStorageWrite) => Promise<boolean>
): Promise<void> {
  return getActiveQueue().flushPendingWrites(retryFn);
}
