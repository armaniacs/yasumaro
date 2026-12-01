import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PersistentRetryQueue, chunkArray, type RetryableItem } from '../queue/persistentRetryQueue.js';
import type { QueueStorageAdapter } from '../queue/queueStorageAdapter.js';
import { addLog } from '../../utils/logger/core.js';
import { LogType } from '../../utils/logger/types.js';

vi.mock('../../utils/logger/types.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    LogType: { INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR', DEBUG: 'DEBUG' },
  }),
);
vi.mock('../../utils/logger/core.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    LogType: { INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR', DEBUG: 'DEBUG' },
  }),
);

interface TestItem extends RetryableItem {
  id: string;
  data: string;
}

function makeItem(id: string, data = 'test'): TestItem {
  return { id, data, createdAt: Date.now(), retryCount: 0 };
}

function createMockAdapter() {
  const store: Record<string, unknown[]> = {};
  const load = vi.fn(async (key: string) => (store[key] ?? []) as unknown[]);
  const save = vi.fn(async (key: string, items: unknown[]) => { store[key] = items; });
  return {
    store,
    load,
    save,
  } as {
    store: Record<string, unknown[]>;
    load: typeof load;
    save: typeof save;
  } & QueueStorageAdapter;
}

describe('PersistentRetryQueue', () => {
  let adapter: ReturnType<typeof createMockAdapter>;
  let queue: PersistentRetryQueue<TestItem>;

  beforeEach(() => {
    adapter = createMockAdapter();
  });

  describe('flush() without persistPerItem', () => {
    beforeEach(() => {
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
      });
    });

    it('returns empty array for empty queue', async () => {
      const result = await queue.flush(async () => true);
      expect(result).toEqual([]);
    });

    it('removes items when handler returns true', async () => {
      await queue.enqueue(makeItem('a'));
      await queue.enqueue(makeItem('b'));

      const remaining = await queue.flush(async () => true);
      expect(remaining).toEqual([]);
      expect(adapter.store['test']).toEqual([]);
    });

    it('keeps items when handler returns false and increments retryCount', async () => {
      await queue.enqueue(makeItem('a'));

      const remaining = await queue.flush(async () => false);
      expect(remaining).toHaveLength(1);
      expect(remaining[0]?.retryCount).toBe(1);
    });

    it('increments retryCount on handler error', async () => {
      await queue.enqueue(makeItem('a'));

      const remaining = await queue.flush(async () => { throw new Error('fail'); });
      expect(remaining).toHaveLength(1);
      expect(remaining[0]?.retryCount).toBe(1);
      expect(remaining[0]?.lastError).toBe('fail');
    });
  });

  describe('flush() with persistPerItem', () => {
    it('saves after each processed item', async () => {
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
        persistPerItem: true,
      });

      await queue.enqueue(makeItem('a'));
      await queue.enqueue(makeItem('b'));
      await queue.enqueue(makeItem('c'));

      // Reset to ignore enqueue save counts
      adapter.save.mockClear();

      await queue.flush(async () => false);

      // save called: once per item (3) + final save (1) = 4 times
      expect(adapter.save).toHaveBeenCalledTimes(4);
    });

    it('does not save intermediate state without persistPerItem', async () => {
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
        persistPerItem: false,
      });

      await queue.enqueue(makeItem('a'));
      await queue.enqueue(makeItem('b'));

      // Reset to ignore enqueue save counts
      adapter.save.mockClear();

      await queue.flush(async () => false);

      // save called: only final save (1 time)
      expect(adapter.save).toHaveBeenCalledTimes(1);
    });

    it('persists retryCount progress after each failing item', async () => {
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
        persistPerItem: true,
      });

      await queue.enqueue(makeItem('a'));
      await queue.enqueue(makeItem('b'));

      const savedStates: { retryCount: number; id: string }[][] = [];
      adapter.save.mockImplementation(async (key: string, items: unknown[]) => {
        adapter.store[key] = items;
        savedStates.push((items as TestItem[]).map(i => ({ retryCount: i.retryCount, id: i.id })));
      });

      await queue.flush(async () => false);

      // After first item (a fails): remaining = [a(retry=1)]
      expect(savedStates[0]).toEqual([{ retryCount: 1, id: 'a' }]);
      // After second item (b fails): remaining = [a(retry=1), b(retry=1)]
      expect(savedStates[1]).toEqual([
        { retryCount: 1, id: 'a' },
        { retryCount: 1, id: 'b' },
      ]);
    });
  });

  describe('flush() with maxRetryCount', () => {
    it('drops items that exceed max retry count', async () => {
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
        maxRetryCount: 2,
      });

      await queue.enqueue(makeItem('a'));

      // First flush: retryCount becomes 1
      await queue.flush(async () => false);
      expect(adapter.store['test']).toHaveLength(1);
      expect((adapter.store['test']?.[0] as TestItem).retryCount).toBe(1);

      // Second flush: retryCount becomes 2, dropped (>= maxRetryCount)
      await queue.flush(async () => false);
      expect(adapter.store['test']).toHaveLength(0);
    });
  });

  describe('flush() with TTL', () => {
    it('drops expired items', async () => {
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
        ttlMs: 1000,
      });

      const expired: TestItem = { id: 'old', data: 'old', createdAt: Date.now() - 2000, retryCount: 0 };
      adapter.store['test'] = [expired];

      await queue.flush(async () => true);
      expect(adapter.store['test']).toHaveLength(0);
    });
  });

  describe('flush() with maxJobsPerCycle', () => {
    it('processes only maxJobsPerCycle items per flush', async () => {
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
        maxJobsPerCycle: 2,
      });

      await queue.enqueue(makeItem('a'));
      await queue.enqueue(makeItem('b'));
      await queue.enqueue(makeItem('c'));

      let callCount = 0;
      await queue.flush(async () => { callCount++; return true; });

      expect(callCount).toBe(2);
      expect(adapter.store['test']).toHaveLength(1);
    });
  });

  describe('flushBatch()', () => {
    beforeEach(() => {
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
        maxRetryCount: 3,
        persistPerItem: true,
      });
    });

    it('processes items in batches and removes successful items', async () => {
      for (let i = 0; i < 5; i++) {
        await queue.enqueue(makeItem(`${i}`));
      }

      await queue.flushBatch(async (items) => items.map(() => true), 2);

      expect(adapter.store['test']).toEqual([]);
    });

    it('retains failed items with incremented retryCount', async () => {
      await queue.enqueue(makeItem('a'));
      await queue.enqueue(makeItem('b'));

      await queue.flushBatch(async () => [false, false], 2);

      const remaining = adapter.store['test'] as TestItem[];
      expect(remaining).toHaveLength(2);
      expect(remaining[0]?.retryCount).toBe(1);
      expect(remaining[1]?.retryCount).toBe(1);
    });

    it('drops items that exceed max retry count', async () => {
      // Enqueue items that already have retryCount = 2
      adapter.store['test'] = [
        makeItem('a'),
        makeItem('b'),
      ];
      (adapter.store['test'][0] as TestItem).retryCount = 2;
      (adapter.store['test'][1] as TestItem).retryCount = 2;

      await queue.flushBatch(async () => [false, false], 2);

      // Both should be dropped (retryCount 2 + 1 = 3 >= maxRetryCount 3)
      expect(adapter.store['test']).toHaveLength(0);
    });

    it('handles batch handler throwing', async () => {
      await queue.enqueue(makeItem('a'));
      await queue.enqueue(makeItem('b'));

      await queue.flushBatch(async () => { throw new Error('batch fail'); }, 2);

      const remaining = adapter.store['test'] as TestItem[];
      expect(remaining).toHaveLength(2);
      expect(remaining[0]?.retryCount).toBe(1);
      expect(remaining[0]?.lastError).toBe('batch fail');
    });

    it('drops expired items from batch', async () => {
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
        maxRetryCount: 3,
        ttlMs: 1000,
        persistPerItem: true,
      });

      const expired: TestItem = { id: 'old', data: 'old', createdAt: Date.now() - 2000, retryCount: 0 };
      const fresh: TestItem = { id: 'new', data: 'new', createdAt: Date.now(), retryCount: 0 };
      adapter.store['test'] = [expired, fresh];

      const receivedIds: string[] = [];
      await queue.flushBatch(async (items) => {
        receivedIds.push(...items.map(i => i.id));
        return items.map(() => true);
      }, 50);

      expect(receivedIds).toEqual(['new']);
      expect(adapter.store['test']).toEqual([]);
    });

    it('saves after each batch for SW resilience', async () => {
      for (let i = 0; i < 5; i++) {
        await queue.enqueue(makeItem(`${i}`));
      }

      const saveCalls = adapter.save.mock.calls.length;
      await queue.flushBatch(async () => [true, true], 2);

      // save called: batch 1 (items 0,1) + batch 2 (items 2,3) + batch 3 (item 4) + final = 4
      expect(adapter.save.mock.calls.length).toBe(saveCalls + 4);
    });

    it('drops records silently when no fallback owner is wired (pre-onDropped bug pin)', async () => {
      // Regression pin: before the onDropped contract, flushBatch dropped a
      // final-attempt failure from the queue with only a WARN log and no way
      // for the consumer to observe the loss.
      const item = { id: 'a', data: 'x', createdAt: Date.now(), retryCount: 2 } as TestItem;
      adapter.store['test'] = [item];

      await queue.flushBatch(async () => [false], 10);

      expect(adapter.store['test']).toEqual([]);
    });
  });

  describe('flushBatch() with onDropped', () => {
    let onDropped: (item: TestItem, reason: 'max-retries' | 'ttl') => Promise<void> | void;

    beforeEach(() => {
      adapter = createMockAdapter();
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
        maxRetryCount: 3,
        ttlMs: 1000,
        persistPerItem: true,
      });
      onDropped = vi.fn().mockResolvedValue(undefined);
    });

    it('reports over-retry and TTL filter drops via onDropped (same contract as flush)', async () => {
      const atLimit: TestItem = { id: 'at-limit', data: 'x', createdAt: Date.now(), retryCount: 3 };
      const expired: TestItem = { id: 'expired', data: 'x', createdAt: Date.now() - 2000, retryCount: 0 };
      const fresh: TestItem = { id: 'fresh', data: 'x', createdAt: Date.now(), retryCount: 0 };
      adapter.store['test'] = [atLimit, expired, fresh];

      await queue.flushBatch(async (items) => items.map(() => true), 50, onDropped);

      expect(onDropped).toHaveBeenCalledTimes(2);
      expect(onDropped).toHaveBeenCalledWith(atLimit, 'max-retries');
      expect(onDropped).toHaveBeenCalledWith(expired, 'ttl');
      expect(onDropped).not.toHaveBeenCalledWith(fresh, expect.anything());
      expect(adapter.store['test']).toEqual([]);
    });

    it('reports handler-false over-retry drops via onDropped', async () => {
      const item: TestItem = { id: 'a', data: 'x', createdAt: Date.now(), retryCount: 2 };
      adapter.store['test'] = [item];

      await queue.flushBatch(async () => [false], 10, onDropped);

      // retryCount 2 -> 3 >= maxRetryCount 3: terminal drop, must reach the consumer
      expect(onDropped).toHaveBeenCalledTimes(1);
      expect(onDropped).toHaveBeenCalledWith(item, 'max-retries');
      expect(adapter.store['test']).toEqual([]);
    });

    it('reports batch-throw over-retry drops via onDropped', async () => {
      const item: TestItem = { id: 'a', data: 'x', createdAt: Date.now(), retryCount: 2 };
      adapter.store['test'] = [item];

      await queue.flushBatch(async () => { throw new Error('batch fail'); }, 10, onDropped);

      expect(onDropped).toHaveBeenCalledTimes(1);
      expect(onDropped).toHaveBeenCalledWith(item, 'max-retries');
      expect(adapter.store['test']).toEqual([]);
    });

    it('does not report successful or retained items via onDropped', async () => {
      const ok = makeItem('ok');
      const retained = makeItem('retained');
      adapter.store['test'] = [ok, retained];

      await queue.flushBatch(async () => [true, false], 10, onDropped);

      expect(onDropped).not.toHaveBeenCalled();
      expect((adapter.store['test'] as TestItem[]).map(i => i.id)).toEqual(['retained']);
    });

    it('swallows a throwing onDropped and completes the flush (same contract as flush)', async () => {
      const item: TestItem = { id: 'a', data: 'x', createdAt: Date.now(), retryCount: 3 };
      adapter.store['test'] = [item];
      const throwing = vi.fn().mockRejectedValue(new Error('fallback owner failed'));

      await expect(queue.flushBatch(async () => [true], 10, throwing)).resolves.toEqual([]);

      expect(throwing).toHaveBeenCalledTimes(1);
      expect(addLog).toHaveBeenCalledWith(
        LogType.ERROR,
        'test: onDropped callback failed',
        expect.objectContaining({ error: expect.stringContaining('fallback owner failed') })
      );
    });

    it('keeps the WARN log path when onDropped is omitted (no silent drop either way)', async () => {
      const item: TestItem = { id: 'a', data: 'x', createdAt: Date.now(), retryCount: 3 };
      adapter.store['test'] = [item];

      await queue.flushBatch(async () => [true], 10);

      expect(adapter.store['test']).toEqual([]);
      expect(addLog).toHaveBeenCalledWith(
        LogType.WARN,
        'test: item exceeded max retries or TTL, dropping',
        expect.objectContaining({ id: 'a' })
      );
    });
  });

  describe('chunkArray()', () => {
    it('returns one chunk when items are fewer than size', () => {
      expect(chunkArray([1, 2, 3], 50)).toEqual([[1, 2, 3]]);
    });

    it('splits exactly at the chunk size boundary', () => {
      const items50 = Array.from({ length: 50 }, (_, i) => i);
      expect(chunkArray(items50, 50)).toHaveLength(1);

      const items51 = Array.from({ length: 51 }, (_, i) => i);
      const chunks = chunkArray(items51, 50);
      expect(chunks).toHaveLength(2);
      expect(chunks[0]).toHaveLength(50);
      expect(chunks[1]).toHaveLength(1);
    });
  });

  describe('filterExpiredAndOverRetry()', () => {
    it('drops items older than ttlMs, keeps fresh ones', () => {
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
        ttlMs: 1000,
      });

      const fresh = makeItem('fresh');
      const stale: TestItem = { id: 'stale', data: 'old', createdAt: Date.now() - 2000, retryCount: 0 };

      const { kept, dropped } = queue.filterExpiredAndOverRetry([fresh, stale]);

      expect(kept).toEqual([fresh]);
      expect(dropped).toEqual([stale]);
    });

    it('drops items at or over maxRetryCount, keeps items under the limit', () => {
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
        maxRetryCount: 3,
      });

      const underLimit = { ...makeItem('under'), retryCount: 2 };
      const atLimit = { ...makeItem('at'), retryCount: 3 };

      const { kept, dropped } = queue.filterExpiredAndOverRetry([underLimit, atLimit]);

      expect(kept).toEqual([underLimit]);
      expect(dropped).toEqual([atLimit]);
    });

    it('keeps everything when neither ttlMs nor maxRetryCount is configured', () => {
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
      });

      const item = { ...makeItem('a'), createdAt: Date.now() - 999999999, retryCount: 999 };

      const { kept, dropped } = queue.filterExpiredAndOverRetry([item]);

      expect(kept).toEqual([item]);
      expect(dropped).toEqual([]);
    });

    it('is the single filter flush() delegates to — expired items never reach the handler', async () => {
      queue = new PersistentRetryQueue<TestItem>(adapter, {
        storageKey: 'test',
        maxSize: 100,
        logLabel: 'test',
        ttlMs: 1000,
      });
      const stale: TestItem = { id: 'stale', data: 'old', createdAt: Date.now() - 2000, retryCount: 0 };
      adapter.store['test'] = [stale];

      let handlerCalls = 0;
      const remaining = await queue.flush(async () => {
        handlerCalls++;
        return true;
      });

      expect(handlerCalls).toBe(0);
      expect(remaining).toEqual([]);
    });
  });
});
