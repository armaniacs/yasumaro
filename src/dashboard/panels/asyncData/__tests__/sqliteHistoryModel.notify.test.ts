/**
 * sqliteHistoryModel.notify.test.ts
 * Pins the shared notify seam (PBI 2026-12-03-12) and the loadSettled
 * reducer routing of fetchData's finally block.
 *
 * Contracts pinned here:
 *  - one throwing listener never breaks the others; the exception surfaces
 *    through the logError seam (ErrorCode.INTERNAL_ERROR, source
 *    'sqliteHistoryModel'), never to the caller;
 *  - notify iterates a SNAPSHOT of the listener set: a listener that
 *    subscribes another listener mid-notify is not visited in the same pass
 *    (the unified policy of the former snapshot/live split);
 *  - the same seam guards the pending-pages listener set;
 *  - a settled fetch (success, service error, or throw) clears loading via
 *    the loadSettled reducer action, not a direct state assignment.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../../utils/logger/api.js', () => ({
  logInfo: vi.fn().mockResolvedValue(undefined),
  logWarn: vi.fn().mockResolvedValue(undefined),
  logError: vi.fn().mockResolvedValue(undefined),
  logDebug: vi.fn().mockResolvedValue(undefined),
}));

import { createSqliteHistoryModel } from '../sqliteHistoryModel.js';
import type { PendingPagesSource } from '../sqliteHistoryModel.js';
import type { PendingPage } from '../../../../utils/pendingStorage.js';
import { logError } from '../../../../utils/logger/api.js';
import { ErrorCode } from '../../../../utils/logger/types.js';

const mockedLogError = logError as unknown as ReturnType<typeof vi.fn>;

function pendingStub(url: string): PendingPage {
  return { url, title: 'A', timestamp: 1, reason: 'cache-control', expiry: 9 };
}

/** Injected pending-pages source with a controllable list. */
function fakePendingSource(pages: PendingPage[] = []): PendingPagesSource {
  return {
    load: vi.fn().mockResolvedValue(pages),
    subscribe: vi.fn().mockReturnValue(() => undefined),
  };
}

beforeEach(() => {
  mockedLogError.mockClear();
});

describe('sqliteHistoryModel — shared notify seam (notifySet)', () => {
  it('a throwing state listener does not break the others and reaches the logError seam', async () => {
    const queryHistory = vi.fn().mockResolvedValue({ data: { rows: [], total: 0 } });
    const model = createSqliteHistoryModel({ queryHistory });
    const after = vi.fn();
    model.subscribe(() => {
      throw new Error('listener bug');
    });
    model.subscribe(after);

    await model.fetchData({ page: 0 });

    expect(after).toHaveBeenCalled();
    expect(mockedLogError).toHaveBeenCalledWith(
      'sqliteHistoryModel: subscriber threw during notify',
      expect.objectContaining({ error: expect.stringContaining('listener bug') }),
      ErrorCode.INTERNAL_ERROR,
      'sqliteHistoryModel',
    );
  });

  it('a throwing pending-pages listener does not break the others and reaches the logError seam', async () => {
    const pendingSource = fakePendingSource([pendingStub('https://a.dev/1')]);
    const queryHistory = vi.fn().mockResolvedValue({ data: { rows: [], total: 0 } });
    const model = createSqliteHistoryModel({ queryHistory, pendingPages: pendingSource });
    const after = vi.fn();
    model.subscribePending(() => {
      throw new Error('pending listener bug');
    });
    model.subscribePending(after);

    await model.loadPendingPages();

    expect(after).toHaveBeenCalled();
    expect(mockedLogError).toHaveBeenCalledWith(
      'sqliteHistoryModel: pending subscriber threw during notify',
      expect.objectContaining({ error: expect.stringContaining('pending listener bug') }),
      ErrorCode.INTERNAL_ERROR,
      'sqliteHistoryModel',
    );
  });

  it('notify visits a snapshot: a listener subscribed mid-notify is not called in the same pass', () => {
    const model = createSqliteHistoryModel();
    const latecomer = vi.fn();
    let subscribed = false;
    model.subscribe(() => {
      if (!subscribed) {
        subscribed = true;
        model.subscribe(latecomer);
      }
    });

    // selectEntry notifies exactly once: the latecomer subscribed during
    // that pass must not be visited by it.
    model.selectEntry(1, true);
    expect(latecomer).not.toHaveBeenCalled();

    // The next notify sees it (the subscription itself persisted).
    model.selectEntry(2, true);
    expect(latecomer).toHaveBeenCalledTimes(1);
  });

  it('pending notify visits a snapshot: a listener unsubscribed before its turn still runs once', async () => {
    const pendingSource = fakePendingSource();
    const queryHistory = vi.fn().mockResolvedValue({ data: { rows: [], total: 0 } });
    const model = createSqliteHistoryModel({ queryHistory, pendingPages: pendingSource });
    let unsubSecond: () => void = () => undefined;
    // The unsubscriber is visited FIRST, so the second listener is removed
    // from the live set before its turn — the snapshot still visits it.
    const first = vi.fn(() => {
      unsubSecond();
    });
    model.subscribePending(first);
    const second = vi.fn();
    unsubSecond = model.subscribePending(second);

    await model.loadPendingPages();

    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe('sqliteHistoryModel — fetchData settles through the loadSettled reducer action', () => {
  it('a thrown query clears loading and keeps the error (finally via dispatch)', async () => {
    const queryHistory = vi.fn().mockRejectedValue(new Error('boom'));
    const model = createSqliteHistoryModel({ queryHistory });

    await model.fetchData({ page: 0 });

    const state = model.getState();
    expect(state.loading).toBe(false);
    expect(state.error).toContain('boom');
    expect(state.entries).toEqual([]);
  });

  it('a service-error result clears loading without dropping the error state', async () => {
    const queryHistory = vi.fn().mockResolvedValue({ error: 'db unavailable' });
    const model = createSqliteHistoryModel({ queryHistory });

    await model.fetchData({ page: 0 });

    const state = model.getState();
    expect(state.loading).toBe(false);
    expect(state.error).toBe('historyLoadError');
  });

  it('a success result clears loading with rows committed', async () => {
    const queryHistory = vi.fn().mockResolvedValue({ data: { rows: [], total: 0 } });
    const model = createSqliteHistoryModel({ queryHistory });

    await model.fetchData({ page: 0 });

    expect(model.getState().loading).toBe(false);
    expect(model.getState().error).toBeNull();
  });
});
