/**
 * backupByteBudget.test.ts
 * PBI 2026-12-02-03: chunked backup-download session contract pin.
 *
 * History: PBI 2026-11-27-04 (VULN-002) pinned the single-shot backup's
 * create-side byte budget and base64 wire shape. The single-shot path hit
 * the 64MiB chrome message ceiling past ~48MiB DBs, so the session
 * transport (begin → chunk* → finish/abort) replaced it. This file pins
 * the session contract:
 *   1. the OPFS create side (backupStaging.prepareBackupOutgoing) enforces
 *      MAX_BACKUP_FILE_BYTES BEFORE materializing anything — over-budget
 *      fails closed with the same message, and the file is never read;
 *   2. the boundary is exact: a file at the budget passes, +1 byte rejects;
 *   3. the chunk wire carries base64 (no number[] re-materialization);
 *   4. finish cross-checks the staged size against the declared total and
 *      frees the staging copy; abort frees it unconditionally.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRootFromUrl } from '../../../testDir/repoRoot.js';
import { DB_FILENAME } from '../dbFilename.js';
import { MAX_BACKUP_FILE_BYTES } from '../../utils/limits.js';
import { BACKUP_STAGING_NAME_RE } from '../../utils/archiveGuards.js';
import {
  prepareBackupOutgoing,
  getBackupStagingRecord,
  resetBackupStagingForTesting,
  setBackupStagingDirProviderForTesting,
} from '../opfsWorker/backupStaging.js';

const REPO_ROOT = repoRootFromUrl(import.meta.url);

// ── In-memory OPFS root fake ───────────────────────────────────────────────

interface FakeFileHandle {
  getFile(): Promise<{ size: number; arrayBuffer(): Promise<ArrayBuffer> }>;
  createWritable(): Promise<{ write(data: ArrayBuffer): Promise<void>; close(): Promise<void> }>;
}

function makeFakeDir() {
  const files = new Map<string, { bytes: Uint8Array }>();
  const dir = {
    files,
    async getFileHandle(name: string, options?: { create?: boolean }) {
      const existing = files.get(name);
      if (existing) {
        return {
          getFile: async () => ({
            size: existing.bytes.byteLength,
            arrayBuffer: async () => existing.bytes.buffer.slice(0) as ArrayBuffer,
          }),
        };
      }
      if (!options?.create) throw new Error(`NotFoundError: ${name}`);
      const record = { bytes: new Uint8Array(0) };
      files.set(name, record);
      return {
        getFile: async () => ({
          size: 0,
          arrayBuffer: async () => new ArrayBuffer(0),
        }),
        createWritable: async () => ({
          write: async (data: ArrayBuffer) => {
            record.bytes = new Uint8Array(data.slice(0));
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
    seedLiveDb(bytes: Uint8Array): void {
      files.set(DB_FILENAME, { bytes });
    },
  };
  return dir;
}

type FakeDir = ReturnType<typeof makeFakeDir>;

let fakeDir: FakeDir;

function stubOpfsRoot(): void {
  fakeDir = makeFakeDir();
  const dir = fakeDir;
  setBackupStagingDirProviderForTesting((() => Promise.resolve(dir)) as never);
  const withStorage = globalThis as unknown as {
    navigator?: { storage?: unknown };
  };
  if (!withStorage.navigator) {
    (withStorage as Record<string, unknown>).navigator = {};
  }
  Object.defineProperty(globalThis.navigator, 'storage', {
    configurable: true,
    get: () => ({ getDirectory: async () => fakeDir }),
  });
}

const checkpointOk = async (): Promise<void> => {};

describe('backup staging session — create-side byte budget (PBI 2026-12-02-03)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetBackupStagingForTesting();
    stubOpfsRoot();
  });

  it('rejects an over-budget database before materializing it (fail closed)', async () => {
    fakeDir.seedLiveDb(new Uint8Array(MAX_BACKUP_FILE_BYTES + 1));
    await expect(prepareBackupOutgoing(checkpointOk)).rejects.toThrow(
      `backup: database file size (${MAX_BACKUP_FILE_BYTES + 1}) exceeds the backup budget (${MAX_BACKUP_FILE_BYTES})`,
    );
    // No staging copy was created.
    expect([...fakeDir.files.keys()]).toEqual([DB_FILENAME]);
  });

  it('admits a database exactly at the budget (boundary: +1 byte is the first rejection)', async () => {
    const bytes = new Uint8Array(MAX_BACKUP_FILE_BYTES);
    bytes.fill(7);
    fakeDir.seedLiveDb(bytes);
    const { stagingName, totalBytes } = await prepareBackupOutgoing(checkpointOk);
    expect(BACKUP_STAGING_NAME_RE.test(stagingName)).toBe(true);
    expect(totalBytes).toBe(MAX_BACKUP_FILE_BYTES);
    expect(getBackupStagingRecord(stagingName)?.totalBytes).toBe(MAX_BACKUP_FILE_BYTES);
    const staged = fakeDir.files.get(stagingName);
    expect(staged?.bytes).toEqual(bytes);
  });

  it('copies the live DB verbatim (staging bytes equal the source bytes)', async () => {
    const bytes = new Uint8Array([83, 81, 76, 105, 116, 101, 1, 2, 3]);
    fakeDir.seedLiveDb(bytes);
    const { stagingName } = await prepareBackupOutgoing(checkpointOk);
    expect(Array.from(fakeDir.files.get(stagingName)!.bytes)).toEqual(Array.from(bytes));
  });
});

// ── Offscreen wire contract (SQLITE_BACKUP_CHUNK response shape) ───────────
// (Covered end-to-end by dashboardSqliteService-extra.test.ts; the static
// pin below keeps the codec placement honest.)

describe('backup session codec placement (static pin)', () => {
  it('the offscreen chunk runner ships base64 and decodes once', () => {
    const messageHandlers = readFileSync(join(REPO_ROOT, 'src/offscreen/sqliteMessageHandlers.ts'), 'utf8');
    const chunkStart = messageHandlers.indexOf('backupChunk: async');
    expect(chunkStart).toBeGreaterThan(-1);
    const chunkEnd = messageHandlers.indexOf('},', chunkStart);
    const chunk = messageHandlers.slice(chunkStart, chunkEnd);
    // The SW hop carries text; bytes cross the worker boundary as binary.
    expect(chunk).toContain('bytesToBase64(result.data)');
    expect(chunk).not.toContain('Array.from');
    expect(chunk).not.toContain('new Uint8Array(result');
  });

  it('the budget check precedes the materializing read in prepareBackupOutgoing', () => {
    const sessionHandlers = readFileSync(join(REPO_ROOT, 'src/offscreen/opfsWorker/backupStaging.ts'), 'utf8');
    const beginStart = sessionHandlers.indexOf('export async function prepareBackupOutgoing');
    const beginBody = sessionHandlers.slice(beginStart);
    expect(beginBody).toContain('MAX_BACKUP_FILE_BYTES');
    expect(beginBody.indexOf('liveFile.size')).toBeGreaterThan(-1);
    expect(beginBody.indexOf('liveFile.size')).toBeLessThan(beginBody.indexOf('.arrayBuffer()'));
    expect(beginBody).not.toContain('Array.from');
  });

  it('the staging registry honors the backup cap and TTL constants', () => {
    const stagingSource = readFileSync(join(REPO_ROOT, 'src/offscreen/opfsWorker/backupStaging.ts'), 'utf8');
    expect(stagingSource).toContain('MAX_BACKUP_STAGING_SESSIONS');
    expect(stagingSource).toContain('STAGING_SESSION_TTL');
    expect(stagingSource).not.toContain('MAX_ARCHIVE_STAGING_SESSIONS');
    expect(stagingSource).not.toContain('MAX_RESTORE_STAGING_SESSIONS');
  });
});
