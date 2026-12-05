/**
 * stagingEvictSweepTiming.test.ts
 * Freeze pin for the evict/sweep timing difference between the archive and
 * restore staging registries (PBI 2026-12-05-08).
 *
 * The two twins share the cap/TTL/sweep shell but run it with different
 * timing, and unifying that timing would be a behavior change. This file
 * pins BOTH sites' timing at the observable-result level BEFORE the shell
 * is extracted into stagingRegistryFactory.ts, so the refactor cannot
 * silently normalize it:
 *   - archive: the VULN-001 guard runs only on the at-cap path; the
 *     eviction itself completes the OPFS cleanup (an internal orphan sweep
 *     runs only when it actually evicted something). Below cap — and at cap
 *     with nothing expired — prepare performs zero OPFS work.
 *   - restore: an at-cap eviction deletes registry entries only; every
 *     begin sweeps orphan files unconditionally (even below cap with
 *     nothing to evict) before the cap is re-checked.
 * Clock is injected (fake Date only); no real-time waits.
 */
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import type { Mock } from 'vitest';
import {
  MAX_ARCHIVE_STAGING_SESSIONS,
  MAX_RESTORE_STAGING_SESSIONS,
  STAGING_SESSION_TTL,
} from '../../utils/limits.js';
import {
  prepareIncoming,
  prepareOutgoing,
  isStagingRegistered,
  resetArchiveStagingForTesting,
  setArchiveStagingDirProviderForTesting,
} from '../opfsWorker/archiveStaging.js';
import {
  prepareRestoreIncoming,
  getRestoreStagingRecord,
  resetRestoreStagingForTesting,
  setRestoreStagingDirProviderForTesting,
} from '../opfsWorker/restoreStaging.js';

const T0 = 1_760_000_000_000;

interface FakeArchiveFile {
  remove: Mock;
}

/** Archive root: prepare issues names only; clients write the staged bytes. */
function makeArchiveFakeDir() {
  const files = new Map<string, FakeArchiveFile>();
  return {
    files,
    async removeEntry(name: string): Promise<void> {
      if (!files.has(name)) throw new Error('NotFoundError');
      files.get(name)!.remove();
      files.delete(name);
    },
    async *entries(): AsyncGenerator<[string, FakeArchiveFile]> {
      for (const [name, entry] of files) yield [name, entry];
    },
  };
}

/** Restore root: begin creates (truncates) the staging file itself. */
function makeRestoreFakeRoot() {
  const files = new Set<string>();
  return {
    files,
    async getFileHandle(name: string, opts?: { create?: boolean }): Promise<unknown> {
      if (!opts?.create && !files.has(name)) throw new Error(`NotFoundError: ${name}`);
      files.add(name);
      return {
        createSyncAccessHandle: async () => ({
          truncate: (_size: number) => undefined,
          flush: () => undefined,
          close: () => undefined,
        }),
      };
    },
    async removeEntry(name: string): Promise<void> {
      if (!files.has(name)) throw new Error('NotFoundError');
      files.delete(name);
    },
    async *entries(): AsyncGenerator<[string, unknown]> {
      for (const name of [...files]) yield [name, {}];
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('archive evict/sweep timing (frozen: eviction-time internal sweep)', () => {
  let fakeDir: ReturnType<typeof makeArchiveFakeDir>;

  beforeEach(() => {
    resetArchiveStagingForTesting();
    fakeDir = makeArchiveFakeDir();
    setArchiveStagingDirProviderForTesting(async () => fakeDir as never);
  });

  it('below cap, prepare runs no eviction and no sweep: expired sessions and orphan files stay', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    const first = await prepareIncoming();
    fakeDir.files.set(first, { remove: vi.fn() });

    // Well past the TTL, but the registry is below cap: the guard (and with
    // it the eviction and the sweep) never runs on the normal path.
    vi.setSystemTime(T0 + STAGING_SESSION_TTL + 1);
    const orphan = 'archive_outgoing_3f2504e0-4f89-41d3-9a0c-0305e82c3301.db';
    fakeDir.files.set(orphan, { remove: vi.fn() });

    await expect(prepareOutgoing()).resolves.toMatch(/^archive_outgoing_/);

    expect(isStagingRegistered(first)).toBe(true);
    expect(fakeDir.files.has(first)).toBe(true);
    expect(fakeDir.files.has(orphan)).toBe(true);
  });

  it('at cap with expired sessions, eviction and its internal OPFS sweep complete inside the recovering prepare', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    const expiredNames: string[] = [];
    for (let i = 0; i < MAX_ARCHIVE_STAGING_SESSIONS - 1; i++) {
      const n = await prepareIncoming();
      fakeDir.files.set(n, { remove: vi.fn() });
      expiredNames.push(n);
    }
    vi.setSystemTime(T0 + STAGING_SESSION_TTL - 1);
    const liveName = await prepareOutgoing();
    fakeDir.files.set(liveName, { remove: vi.fn() });

    vi.setSystemTime(T0 + STAGING_SESSION_TTL);
    const recovered = await prepareIncoming();

    // By the time prepare returns, the evicted sessions are gone from the
    // registry AND from OPFS: the sweep ran inside the eviction itself.
    expect(isStagingRegistered(recovered)).toBe(true);
    for (const n of expiredNames) {
      expect(isStagingRegistered(n)).toBe(false);
      expect(fakeDir.files.has(n)).toBe(false);
    }
    expect(isStagingRegistered(liveName)).toBe(true);
    expect(fakeDir.files.has(liveName)).toBe(true);
    expect(fakeDir.files.size).toBe(1);
  });

  it('at cap with nothing expired, the guard fails closed WITHOUT sweeping (orphan files survive)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    for (let i = 0; i < MAX_ARCHIVE_STAGING_SESSIONS; i++) {
      const n = await prepareIncoming();
      fakeDir.files.set(n, { remove: vi.fn() });
    }
    const orphan = 'archive_outgoing_3f2504e0-4f89-41d3-9a0c-0305e82c3301.db';
    fakeDir.files.set(orphan, { remove: vi.fn() });

    // Nothing expired, so the eviction evicted nothing and no sweep ran
    // before the cap rejection — the orphan file is untouched.
    await expect(prepareOutgoing()).rejects.toThrow(/archive staging registry is full/);
    expect(fakeDir.files.size).toBe(MAX_ARCHIVE_STAGING_SESSIONS + 1);
    expect(fakeDir.files.has(orphan)).toBe(true);
  });
});

describe('restore evict/sweep timing (frozen: begin-time unconditional sweep)', () => {
  let fakeRoot: ReturnType<typeof makeRestoreFakeRoot>;

  beforeEach(() => {
    resetRestoreStagingForTesting();
    fakeRoot = makeRestoreFakeRoot();
    setRestoreStagingDirProviderForTesting(async () => fakeRoot as never);
  });

  it('below cap, begin still sweeps orphan files unconditionally (nothing to evict)', async () => {
    const orphan = 'restore_incoming_00000000-0000-4000-8000-000000000000.db';
    fakeRoot.files.add(orphan);
    fakeRoot.files.add('yasumaro.db');

    const stagingName = await prepareRestoreIncoming(1, 1);

    // The sweep runs on EVERY begin, not only on the at-cap path.
    expect(fakeRoot.files.has(orphan)).toBe(false);
    expect(fakeRoot.files.has('yasumaro.db')).toBe(true);
    expect(fakeRoot.files.has(stagingName)).toBe(true);
  });

  it('below cap, TTL-expired sessions stay registered (no eviction runs below cap)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    const first = await prepareRestoreIncoming(1, 1);

    vi.setSystemTime(T0 + STAGING_SESSION_TTL + 1);
    await expect(prepareRestoreIncoming(1, 1)).resolves.toBeDefined();

    // The at-cap-only eviction never ran, so the expired session survived —
    // and its registered file stayed sweep-protected.
    expect(getRestoreStagingRecord(first)).toBeDefined();
    expect(fakeRoot.files.has(first)).toBe(true);
  });

  it('at cap, the delete-only evict plus the begin sweep recover the registry and remove evicted files', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    const names: string[] = [];
    for (let i = 0; i < MAX_RESTORE_STAGING_SESSIONS; i++) {
      names.push(await prepareRestoreIncoming(1, 1));
    }
    expect(fakeRoot.files.size).toBe(MAX_RESTORE_STAGING_SESSIONS);

    vi.setSystemTime(T0 + STAGING_SESSION_TTL);
    const recovered = await prepareRestoreIncoming(1, 1);

    expect(getRestoreStagingRecord(recovered)).toBeDefined();
    expect(fakeRoot.files.has(recovered)).toBe(true);
    for (const n of names) {
      expect(getRestoreStagingRecord(n)).toBeUndefined();
      expect(fakeRoot.files.has(n)).toBe(false);
    }
    expect(fakeRoot.files.size).toBe(1);
  });

  it('at cap with nothing expired, the unconditional sweep still runs BEFORE the cap rejection', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    for (let i = 0; i < MAX_RESTORE_STAGING_SESSIONS; i++) {
      await prepareRestoreIncoming(1, 1);
    }
    const orphan = 'restore_incoming_00000000-0000-4000-8000-000000000000.db';
    fakeRoot.files.add(orphan);

    // Mirror-image of the archive pin: the sweep precedes the cap re-check,
    // so the orphan is gone even though the begin itself fails closed.
    await expect(prepareRestoreIncoming(1, 1)).rejects.toThrow(/restore staging registry is full/);
    expect(fakeRoot.files.has(orphan)).toBe(false);
  });
});
