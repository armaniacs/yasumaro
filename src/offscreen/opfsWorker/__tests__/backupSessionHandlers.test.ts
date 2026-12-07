/**
 * backupSessionHandlers.test.ts
 * OPFS worker integration for the chunked backup-download session:
 * budget-gated begin with a verbatim staged copy, offset chunk reads,
 * size cross-checked finish, fail-closed unknown names, and abort cleanup.
 * The OPFS root is a fake; no real OPFS is touched.
 */
import { describe, it, expect, beforeEach, vi, expectTypeOf } from 'vitest';

interface FakeFile {
  bytes: Uint8Array;
}

function makeFakeRoot() {
  const files = new Map<string, FakeFile>();
  return {
    files,
    async getFileHandle(name: string, options?: { create?: boolean }) {
      const existing = files.get(name);
      if (!existing) {
        if (!options?.create) throw new Error(`NotFoundError: ${name}`);
        const created: FakeFile = { bytes: new Uint8Array(0) };
        files.set(name, created);
        return {
          getFile: async () => ({
            size: 0,
            arrayBuffer: async () => new ArrayBuffer(0),
          }),
          createWritable: () => ({
            write: async (data: ArrayBuffer) => {
              created.bytes = new Uint8Array(data.slice(0));
            },
            close: async () => {},
          }),
        };
      }
      return {
        getFile: async () => {
          const bytes = existing.bytes;
          const copy = () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
          return {
            size: bytes.byteLength,
            arrayBuffer: copy,
            slice: (start: number, end?: number) => {
              const sub = bytes.subarray(start, end);
              return {
                arrayBuffer: async () =>
                  sub.buffer.slice(sub.byteOffset, sub.byteOffset + sub.byteLength) as ArrayBuffer,
              };
            },
          };
        },
        createWritable: () => ({
          write: async (data: ArrayBuffer) => {
            existing.bytes = new Uint8Array(data.slice(0));
          },
          close: async () => {},
        }),
      };
    },
    async removeEntry(name: string): Promise<void> {
      if (!files.has(name)) throw new Error('NotFoundError');
      files.delete(name);
    },
    async *entries(): AsyncGenerator<[string, unknown]> {
      for (const name of files.keys()) yield [name, {}];
    },
  };
}

type FakeRoot = ReturnType<typeof makeFakeRoot>;

const CTX = {
  engine: { exec: vi.fn(async (_sql: string) => undefined) },
} as unknown as import('../handlers.js').HandlerContext;

let fakeRoot: FakeRoot;

type Handlers = typeof import('../backupSessionHandlers.js');
type Staging = typeof import('../backupStaging.js');

let handlers: Handlers;
let staging: Staging;

async function loadModules() {
  vi.resetModules();
  handlers = await import('../backupSessionHandlers.js');
  staging = await import('../backupStaging.js');
  staging.setBackupStagingDirProviderForTesting((() => Promise.resolve(fakeRoot)) as never);
}

const LIVE_DB = 'yasumaro.db';

function seedLiveDb(bytes: Uint8Array): void {
  (fakeRoot as { files: Map<string, { bytes: Uint8Array }> }).files.set(LIVE_DB, { bytes });
}

beforeEach(async () => {
  fakeRoot = makeFakeRoot();
  Object.defineProperty(globalThis.navigator, 'storage', {
    configurable: true,
    get: () => ({ getDirectory: async () => fakeRoot }),
  });
  await loadModules();
  staging.resetBackupStagingForTesting();
});

describe('STAGE_BACKUP_BEGIN', () => {
  it('checkpoints, stages a verbatim copy, and issues a registered name', async () => {
    const live = new Uint8Array([83, 81, 76, 105, 116, 101, 1, 2, 3]);
    seedLiveDb(live);
    const { stagingName, totalBytes } = await handlers.handleStageBackupBegin(CTX);
    expect(stagingName).toMatch(/^backup_outgoing_[A-Za-z0-9-]{36}\.db$/);
    expect(totalBytes).toBe(live.byteLength);
    expect(staging.getBackupStagingRecord(stagingName)?.totalBytes).toBe(live.byteLength);
    const staged = (fakeRoot as { files: Map<string, { bytes: Uint8Array }> }).files.get(stagingName);
    expect(staged).toBeDefined();
    expect(Array.from(staged!.bytes)).toEqual(Array.from(live));
    expect(CTX.engine.exec).toHaveBeenCalledWith('PRAGMA wal_checkpoint(TRUNCATE)');
  });

  it('rejects an over-budget live DB before materializing it', async () => {
    seedLiveDb(new Uint8Array(0));
    // Report a huge size without materializing the bytes.
    const files = (fakeRoot as { files: Map<string, { bytes: Uint8Array }> }).files;
    const realGet = fakeRoot.getFileHandle.bind(fakeRoot);
    (fakeRoot as Record<string, unknown>).getFileHandle = async (name: string, options?: { create?: boolean }) => {
      if (name === LIVE_DB && !options?.create) {
        return {
          getFile: async () => ({
            size: 52_428_801,
            arrayBuffer: async (): Promise<ArrayBuffer> => {
              throw new Error('arrayBuffer must not run for an over-budget DB');
            },
          }),
          createWritable: async () => {
            throw new Error('unreachable');
          },
        };
      }
      return realGet(name, options);
    };
    await expect(handlers.handleStageBackupBegin(CTX)).rejects.toThrow(/exceeds the backup budget/);
    expect([...files.keys()].filter((k) => k !== LIVE_DB)).toEqual([]);
  });

  it('sweeps leftovers of previous sessions before issuing', async () => {
    (fakeRoot as { files: Map<string, { bytes: Uint8Array }> }).files.set(
      'backup_outgoing_00000000-0000-4000-8000-000000000000.db',
      { bytes: new Uint8Array([1]) },
    );
    seedLiveDb(new Uint8Array([9, 9]));
    const { stagingName } = await handlers.handleStageBackupBegin(CTX);
    expect(fakeRoot.files.has('backup_outgoing_00000000-0000-4000-8000-000000000000.db')).toBe(false);
    expect(fakeRoot.files.has(stagingName)).toBe(true);
  });
});

describe('STAGE_BACKUP_CHUNK', () => {
  it('serves capped slices of the staged copy', async () => {
    const live = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    seedLiveDb(live);
    const { stagingName } = await handlers.handleStageBackupBegin(CTX);
    const first = await handlers.handleStageBackupChunk(CTX, { stagingName, offset: 0, length: 4 });
    expect(Array.from(first.data)).toEqual([0, 1, 2, 3]);
    const second = await handlers.handleStageBackupChunk(CTX, { stagingName, offset: 4, length: 100 });
    expect(Array.from(second.data)).toEqual([4, 5, 6, 7, 8, 9]);
  });

  it('round-trips a multi-chunk database byte-identically (worker-level parity pin)', async () => {
    const size = 8 * 1024 * 1024 + 1;
    const live = new Uint8Array(size);
    for (let i = 0; i < size; i++) live[i] = i % 251;
    seedLiveDb(live);
    const begin = await handlers.handleStageBackupBegin(CTX);
    expect(begin.totalBytes).toBe(size);
    const assembled = new Uint8Array(size);
    let at = 0;
    while (at < begin.totalBytes) {
      const length = Math.min(8 * 1024 * 1024, begin.totalBytes - at);
      const part = await handlers.handleStageBackupChunk(CTX, { stagingName: begin.stagingName, offset: at, length });
      assembled.set(part.data, at);
      at += part.data.byteLength;
    }
    expect(at).toBe(size);
    expect(Array.from(assembled)).toEqual(Array.from(live));
    const finish = await handlers.handleStageBackupFinish(CTX, { stagingName: begin.stagingName, totalBytes: size });
    expect(finish).toEqual({ finished: true });
  });

  it('fail-closes on an unknown staging name without touching OPFS files', async () => {
    await expect(
      handlers.handleStageBackupChunk(CTX, { stagingName: 'backup_outgoing_nope.db', offset: 0, length: 8 }),
    ).rejects.toThrow(/not a registered|unknown/i);
  });

  it('fail-closes on an offset past the staged size', async () => {
    seedLiveDb(new Uint8Array([1, 2, 3]));
    const { stagingName } = await handlers.handleStageBackupBegin(CTX);
    await expect(handlers.handleStageBackupChunk(CTX, { stagingName, offset: 3, length: 8 })).rejects.toThrow(
      /past the staged size|offset/i,
    );
  });
});

describe('STAGE_BACKUP_FINISH', () => {
  it('cross-checks the size and frees the staging copy', async () => {
    seedLiveDb(new Uint8Array([1, 2, 3, 4]));
    const { stagingName } = await handlers.handleStageBackupBegin(CTX);
    const result = await handlers.handleStageBackupFinish(CTX, { stagingName, totalBytes: 4 });
    expect(result).toEqual({ finished: true });
    expect(fakeRoot.files.has(stagingName)).toBe(false);
    expect(staging.getBackupStagingRecord(stagingName)).toBeUndefined();
  });

  it('rejects a finish whose declared total differs from the staged copy', async () => {
    seedLiveDb(new Uint8Array([1, 2, 3, 4]));
    const { stagingName } = await handlers.handleStageBackupBegin(CTX);
    await expect(handlers.handleStageBackupFinish(CTX, { stagingName, totalBytes: 5 })).rejects.toThrow(
      /does not match/,
    );
    // The staging copy is retained for diagnosis, not swept by the rejection.
    expect(fakeRoot.files.has(stagingName)).toBe(true);
  });
});

describe('STAGE_BACKUP_ABORT', () => {
  it('frees the staging copy and unregisters the session', async () => {
    seedLiveDb(new Uint8Array([1, 2]));
    const { stagingName } = await handlers.handleStageBackupBegin(CTX);
    const result = await handlers.handleStageBackupAbort(CTX, { stagingName });
    expect(result).toEqual({ aborted: true });
    expect(fakeRoot.files.has(stagingName)).toBe(false);
    expect(staging.getBackupStagingRecord(stagingName)).toBeUndefined();
  });

  it('fail-closes on an unknown staging name', async () => {
    await expect(handlers.handleStageBackupAbort(CTX, { stagingName: 'yasumaro.db' })).rejects.toThrow();
  });
});

describe('worker/backend shape contract (PBI 2026-12-06-05, Wave 0)', () => {
  it('begin/chunk results match the shared StageBackup*Result contract', async () => {
    // Runtime pin: the worker answers the exact contract shape the backend
    // projects (cf. the 2026-12-07 empty-chunk incident).
    seedLiveDb(new Uint8Array([1, 2, 3]));
    const begin = await handlers.handleStageBackupBegin(CTX);
    expect(begin.totalBytes).toBe(3);
    expect(typeof begin.stagingName).toBe('string');
    const chunk = await handlers.handleStageBackupChunk(CTX, { stagingName: begin.stagingName, offset: 0, length: 8 });
    expect(chunk).toEqual({ data: new Uint8Array([1, 2, 3]) });
    // Type pin: a shape change on either side of the untyped worker
    // boundary is a type error here. The backend side pins the same
    // contract via OpfsWorkerBackend's callWorkerOk<StageBackup*Result>
    // (dbMaintenance.test.ts annotates its fake proxy with the contract).
    expectTypeOf(begin).toEqualTypeOf<import('../types.js').StageBackupBeginResult>();
    expectTypeOf(chunk).toEqualTypeOf<import('../types.js').StageBackupChunkResult>();
  });
});
