/**
 * persistentRetryQueue.ts
 * Deep queue module that owns retry semantics (TTL, retry count, per-cycle cap)
 * while delegating persistence to a storage adapter.
 *
 * Replaces StorageBackedQueue (PBI-09) and absorbs the retry logic previously
 * scattered across pendingChromeStorageQueue, pendingSqliteQueue, and
 * offlineNetworkQueue.
 */

import { LogType } from '../../utils/logger/types.js';
import { addLog } from '../../utils/logger/core.js';
import { errorMessage } from '../../utils/errorUtils.js';
import { QueueStorageAdapter } from './queueStorageAdapter.js';
import { estimatePayloadSize } from './payload.js';
export { ChromeStorageAdapter, InMemoryAdapter } from './queueStorageAdapter.js';

/**
 * Options for PersistentRetryQueue.
 */
export interface PersistentRetryQueueOptions {
  /** Storage key for the queue data. */
  storageKey: string;
  /** Maximum number of items in the queue. */
  maxSize: number;
  /** Label for log messages. */
  logLabel: string;
  /** Time-to-live in milliseconds. Items older than this are dropped on flush. */
  ttlMs?: number;
  /** Maximum number of retries before an item is dropped. */
  maxRetryCount?: number;
  /** Maximum number of items to process in a single flush cycle. */
  maxJobsPerCycle?: number;
  /** Maximum payload size in bytes. Items exceeding this are dropped on enqueue. */
  maxPayloadBytes?: number;
  /**
   * When true, flush() saves remaining items after every processed item
   * instead of once at the end. This prevents Service Worker termination
   * from losing retry-count progress for already-handled items.
   */
  persistPerItem?: boolean;
}

/**
 * Retry metadata interface. Items that want retry semantics should implement
 * this interface. Items without these fields get simple enqueue/flush behavior.
 */
export interface RetryableItem {
  createdAt: number;
  retryCount: number;
  lastError?: string;
}

/**
 * Deep queue module: owns retry semantics, delegates persistence to adapter.
 */
export class PersistentRetryQueue<T> {
  // VULN-056 (CWE-362): enqueue/flush/flushBatch all do load -> mutate -> save
  // on the same storage key. An enqueue that interleaves with a flush reads the
  // pre-flush snapshot and its save clobbers the flush result (job lost:
  // ['A','B'] -> ['A']). A promise-chain lock runs these one-at-a-time; the SW
  // is single-threaded so chaining is sufficient and avoids a Mutex import
  // cycle through the logger.
  private queueLock: Promise<void> = Promise.resolve();

  constructor(
    private readonly adapter: QueueStorageAdapter,
    private readonly options: PersistentRetryQueueOptions
  ) {}

  private withQueueLock<R>(fn: () => Promise<R>): Promise<R> {
    // Intentional promise chain: the chain itself is the queue mutex.
    // Do not rewrite to await; awaiting would release the lock between calls.
    const run = this.queueLock.then(fn, fn);
    this.queueLock = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  /**
   * Enqueue an item. Best-effort: a persistence failure is logged (and
   * reported via the returned false) but never thrown, so it cannot mask
   * the caller's original write failure.
   *
   * @returns true when the item is durably queued; false when it was
   *          dropped (payload too large) or could not be persisted.
   */
  enqueue(item: T): Promise<boolean> {
    return this.withQueueLock(() => this.enqueueUnlocked(item));
  }

  private async enqueueUnlocked(item: T): Promise<boolean> {
    try {
      // Payload size check (for retryable items with payload)
      if (this.options.maxPayloadBytes && isRetryable(item)) {
        const payload = (item as RetryableItem & { payload?: unknown }).payload;
        if (payload !== undefined) {
          const size = estimatePayloadSize(payload);
          if (size > this.options.maxPayloadBytes) {
            addLog(LogType.WARN, `${this.options.logLabel}: payload too large, dropping job`, {
              size,
              max: this.options.maxPayloadBytes,
            });
            return false;
          }
        }
      }

      const queue = await this.adapter.load<T>(this.options.storageKey);
      queue.push(item);

      // Hard cap: drop oldest items first
      if (queue.length > this.options.maxSize) {
        const dropped = queue.splice(0, queue.length - this.options.maxSize);
        addLog(LogType.WARN, `${this.options.logLabel}: queue full, dropped oldest items`, {
          dropped: dropped.length,
        });
      }

      await this.adapter.save(this.options.storageKey, queue);
      return true;
    } catch (error) {
      addLog(LogType.ERROR, `${this.options.logLabel}: failed to enqueue`, {
        error: errorMessage(error),
      });
      return false;
    }
  }

  /**
   * Flush queued items via handler. Items for which handler returns false or
   * throws are kept in the queue (with retry count incremented if applicable).
   *
   * Returns remaining items. Saves remaining items back to storage.
   * Note: `[]` covers three cases — empty queue, full success, and failed
   * load (logged, snapshot untouched). Callers needing to tell a storage
   * outage apart from an empty queue must load/getQueueSize first (those throw).
   *
   * `onDropped` (PBI 2026-09-25-12) reports every item that leaves the queue
   * as a terminal failure — over-retry, TTL expiry, or the handler failing on
   * the final attempt — so the consumer can hand it to a fallback owner.
   * A throwing onDropped is logged and swallowed: the drop already happened.
   */
  flush(
    handler: (item: T) => Promise<boolean>,
    onDropped?: (item: T, reason: 'max-retries' | 'ttl') => Promise<void> | void
  ): Promise<T[]> {
    return this.withQueueLock(() => this.flushUnlocked(handler, onDropped));
  }

  private async flushUnlocked(
    handler: (item: T) => Promise<boolean>,
    onDropped?: (item: T, reason: 'max-retries' | 'ttl') => Promise<void> | void
  ): Promise<T[]> {
    let items: T[];
    try {
      items = await this.adapter.load<T>(this.options.storageKey);
    } catch (error) {
      // A failed load must not be mistaken for an empty queue: the persisted
      // snapshot is left untouched so the next flush cycle retries it.
      addLog(LogType.ERROR, `${this.options.logLabel}: failed to load queue for flush`, {
        error: errorMessage(error),
      });
      return [];
    }
    if (items.length === 0) return [];

    const maxJobs = this.options.maxJobsPerCycle ?? items.length;
    const toProcess = items.slice(0, maxJobs);
    const untouched = items.slice(maxJobs);
    const remaining: T[] = [];

    const persistState = async (): Promise<void> => {
      await this.saveRemaining([...remaining, ...untouched]);
    };

    const reportDropped = this.makeDropReporter(onDropped);

    const { kept, dropped } = this.filterExpiredAndOverRetry(toProcess);
    for (const item of dropped) {
      addLog(LogType.WARN, `${this.options.logLabel}: item exceeded max retries or TTL, dropping`, {
        id: (item as RetryableItem & { id?: string }).id,
      });
      // filterExpiredAndOverRetry merges over-retry and TTL drops; re-derive
      // the precise reason so onDropped reports what actually happened.
      await reportDropped(item, shouldDrop(item, this.options.maxRetryCount) ? 'max-retries' : 'ttl');
    }
    if (dropped.length > 0 && this.options.persistPerItem) await persistState();

    for (const item of kept) {
      try {
        if (!(await handler(item))) {
          await this.recordFailedItem(item, undefined, remaining, reportDropped);
        }
      } catch (error) {
        await this.recordFailedItem(item, error, remaining, reportDropped);
      }
      if (this.options.persistPerItem) await persistState();
    }

    // Final save (covers both persistPerItem and non-persistPerItem cases)
    await this.saveRemaining([...remaining, ...untouched]);
    return [...remaining, ...untouched];
  }

  /**
   * Build the per-cycle drop reporter behind the onDropped contract. A
   * throwing onDropped is logged and swallowed: the drop already happened,
   * and a failed fallback registration must not abort the remaining items.
   */
  private makeDropReporter(
    onDropped?: (item: T, reason: 'max-retries' | 'ttl') => Promise<void> | void
  ): (item: T, reason: 'max-retries' | 'ttl') => Promise<void> {
    return async (item: T, reason: 'max-retries' | 'ttl'): Promise<void> => {
      if (onDropped === undefined) return;
      try {
        // Awaited on purpose (PBI 2026-09-25-12): the fallback owner must be
        // durably registered before the job leaves the queue, otherwise the
        // recording briefly has no recovery owner at all.
        await onDropped(item, reason);
      } catch (error) {
        addLog(LogType.ERROR, `${this.options.logLabel}: onDropped callback failed`, {
          error: errorMessage(error),
        });
      }
    };
  }

  /**
   * Shared tail of every failed-handler path in flush/flushBatch (returned
   * false or thrown, per item or per batch): bump the retry count, record
   * the error, then either report the terminal drop to onDropped or re-queue
   * the item. Persistence is left to the caller — flush persists per item,
   * flushBatch per chunk.
   */
  private async recordFailedItem(
    item: T,
    error: unknown | undefined,
    remaining: T[],
    reportDropped: (item: T, reason: 'max-retries' | 'ttl') => Promise<void>
  ): Promise<void> {
    incrementRetryCount(item);
    if (error !== undefined) setLastError(item, error);
    if (shouldDrop(item, this.options.maxRetryCount)) {
      addLog(LogType.WARN, `${this.options.logLabel}: item exceeded max retries, dropping`, {
        id: (item as RetryableItem & { id?: string }).id,
      });
      // The fallback owner must be durably registered before the job leaves
      // the queue; a SW death between the two would leave the recording with
      // neither a queue entry nor a pending page.
      await reportDropped(item, 'max-retries');
      return;
    }
    remaining.push(item);
  }

  /**
   * Flush items in batches. Each batch is passed to the handler as an array.
   * The handler returns per-item booleans indicating success/failure.
   * Failed items are retained with retry count incremented.
   *
   * Always persists per-item for Service Worker resilience.
   * Note: `[]` also covers a failed load (logged, snapshot untouched) — see flush().
   *
   * `onDropped` (PBI 2026-10-03-18) reports every terminal drop with the same
   * contract as flush(): over-retry, TTL expiry, or the handler failing on
   * the final attempt. A throwing onDropped is logged and swallowed; when
   * omitted, the WARN logs below still record each drop so it is never silent.
   */
  flushBatch(
    handler: (items: T[]) => Promise<boolean[]>,
    batchSize: number,
    onDropped?: (item: T, reason: 'max-retries' | 'ttl') => Promise<void> | void
  ): Promise<T[]> {
    return this.withQueueLock(() => this.flushBatchUnlocked(handler, batchSize, onDropped));
  }

  private async flushBatchUnlocked(
    handler: (items: T[]) => Promise<boolean[]>,
    batchSize: number,
    onDropped?: (item: T, reason: 'max-retries' | 'ttl') => Promise<void> | void
  ): Promise<T[]> {
    let items: T[];
    try {
      items = await this.adapter.load<T>(this.options.storageKey);
    } catch (error) {
      addLog(LogType.ERROR, `${this.options.logLabel}: failed to load queue for flush`, {
        error: errorMessage(error),
      });
      return [];
    }
    if (items.length === 0) return [];

    const maxJobs = this.options.maxJobsPerCycle ?? items.length;
    const toProcess = items.slice(0, maxJobs);
    const untouched = items.slice(maxJobs);
    const remaining: T[] = [];

    const persistState = async (): Promise<void> => {
      await this.saveRemaining([...remaining, ...untouched]);
    };

    const reportDropped = this.makeDropReporter(onDropped);

    const chunks = chunkArray(toProcess, batchSize);

    for (const chunk of chunks) {
      // Filter expired or max-retry-exceeded items from this chunk
      const { kept: validItems, dropped } = this.filterExpiredAndOverRetry(chunk);
      for (const item of dropped) {
        addLog(LogType.WARN, `${this.options.logLabel}: item exceeded max retries or TTL, dropping`, {
          id: (item as RetryableItem & { id?: string }).id,
        });
        // Same reason re-derivation as flush(): filterExpiredAndOverRetry
        // merges over-retry and TTL drops; report what actually happened.
        await reportDropped(item, shouldDrop(item, this.options.maxRetryCount) ? 'max-retries' : 'ttl');
      }

      if (validItems.length === 0) {
        await persistState();
        continue;
      }

      try {
        const results = await handler(validItems);
        for (let i = 0; i < validItems.length; i++) {
          if (!results[i]) {
            await this.recordFailedItem(validItems[i]!, undefined, remaining, reportDropped);
          }
        }
      } catch (error) {
        // On batch failure, all items in the batch are retained (unless over retry)
        for (const item of validItems) {
          await this.recordFailedItem(item, error, remaining, reportDropped);
        }
      }
      await persistState();
    }

    // Final save
    await this.saveRemaining([...remaining, ...untouched]);
    return [...remaining, ...untouched];
  }

  /**
   * Persist the given items, logging (never throwing) on storage failure.
   * Storage keeps the pre-save snapshot on failure, so pending items survive
   * for the next flush cycle; in-memory progress is unaffected.
   */
  private async saveRemaining(items: T[]): Promise<void> {
    try {
      await this.adapter.save(this.options.storageKey, items);
    } catch (error) {
      addLog(LogType.ERROR, `${this.options.logLabel}: failed to persist remaining items`, {
        error: errorMessage(error),
      });
    }
  }

  /**
   * In-lock read-modify-write for caller-side policies (like URL-merge) that
   * must not interleave with flush — the VULN-056 lock covers these too.
   * Prefer this over load()+save() pairs, which race flush by construction.
   *
   * @returns true when the mutation was persisted; false when loading or
   *          saving failed (logged, never thrown).
   */
  mutate(fn: (items: T[]) => T[] | Promise<T[]>): Promise<boolean> {
    return this.withQueueLock(async () => {
      let items: T[];
      try {
        items = await this.adapter.load<T>(this.options.storageKey);
      } catch (error) {
        addLog(LogType.ERROR, `${this.options.logLabel}: failed to mutate queue`, {
          error: errorMessage(error),
        });
        return false;
      }
      let next: T[];
      try {
        next = await fn(items);
      } catch (error) {
        // Caller-policy failure, not a storage failure — separate message so
        // quota/I-O triage does not misdiagnose a caller bug.
        addLog(LogType.ERROR, `${this.options.logLabel}: failed to apply queue mutation`, {
          error: errorMessage(error),
        });
        return false;
      }
      try {
        await this.adapter.save(this.options.storageKey, next);
        return true;
      } catch (error) {
        addLog(LogType.ERROR, `${this.options.logLabel}: failed to mutate queue`, {
          error: errorMessage(error),
        });
        return false;
      }
    });
  }

  /**
   * Load all items from storage. Rejects on storage failure (best-effort
   * callers must catch) — unlike enqueue/mutate/flush, which log and report
   * failure via false/[] instead of throwing.
   */
  async load(): Promise<T[]> {
    return this.adapter.load<T>(this.options.storageKey);
  }

  /**
   * Save items to storage. Rejects on storage failure (best-effort callers
   * must catch) — unlike enqueue/mutate/flush, which log and report failure
   * via false instead of throwing.
   */
  async save(items: T[]): Promise<void> {
    await this.adapter.save(this.options.storageKey, items);
  }

  /**
   * Get current queue size. Rejects on storage failure (never 0 for a
   * failure) — callers must catch; do not read a throw as "empty".
   */
  async getQueueSize(): Promise<number> {
    const items = await this.adapter.load<T>(this.options.storageKey);
    return items.length;
  }

  /**
   * Split items into those still eligible for processing and those that
   * must be dropped (expired past ttlMs, or already at/over maxRetryCount).
   * The single source of truth for this policy — flush/flushBatch call it
   * internally, and callers needing the same filter outside a flush cycle
   * (e.g. a queue facade's peek/dequeue) should call it too instead of
   * re-deriving expiry themselves.
   */
  filterExpiredAndOverRetry(items: T[]): { kept: T[]; dropped: T[] } {
    const now = Date.now();
    const kept: T[] = [];
    const dropped: T[] = [];
    for (const item of items) {
      if (shouldDrop(item, this.options.maxRetryCount)) {
        dropped.push(item);
        continue;
      }
      if (isRetryable(item) && this.options.ttlMs && now - item.createdAt > this.options.ttlMs) {
        dropped.push(item);
        continue;
      }
      kept.push(item);
    }
    return { kept, dropped };
  }
}

/**
 * Type guard for retryable items.
 */
function isRetryable(item: unknown): item is RetryableItem {
  return (
    typeof item === 'object' &&
    item !== null &&
    'createdAt' in item &&
    'retryCount' in item
  );
}

/**
 * Increment retry count on a retryable item.
 */
function incrementRetryCount(item: unknown): void {
  if (isRetryable(item)) {
    item.retryCount++;
  }
}

/**
 * Set last error on a retryable item.
 */
function setLastError(item: unknown, error: unknown): void {
  if (isRetryable(item)) {
    item.lastError = errorMessage(error);
  }
}

/**
 * Check if item should be dropped based on max retry count.
 */
function shouldDrop(item: unknown, maxRetryCount?: number): boolean {
  if (!maxRetryCount || !isRetryable(item)) return false;
  return item.retryCount >= maxRetryCount;
}

/**
 * Split an array into chunks of at most `size` items.
 * Exported for unit testing and use by flushBatch.
 */
export function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}
