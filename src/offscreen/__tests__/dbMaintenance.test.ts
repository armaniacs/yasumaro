/**
 * dbMaintenance.test.ts
 *
 * Coverage gap PBI (re-audit 2026-08-02): dbMaintenance wrappers were at
 * ~12% coverage. Verify each delegation wrapper forwards to the active
 * backend and propagates success/failure correctly.
 *
 * PBI 2026-10-24-07: the maintenance operations now live in the single
 * SQLite secondary-store module, so this test drives them through that
 * interface (recordsRepo.ts). dbMaintenance.ts remains as a re-export shim.
 */

import { vi } from 'vitest';
import { purgeOldRecords, purgeContent, backupBegin, backupChunk, backupFinish, backupAbort, sqliteHealthCheck } from '../recordsRepo.js';

const backend = vi.hoisted(() => ({
  purgeOldRecords: vi.fn(),
  purgeContent: vi.fn(),
  backupBegin: vi.fn(),
  backupChunk: vi.fn(),
  backupFinish: vi.fn(),
  backupAbort: vi.fn(),
  healthCheck: vi.fn(),
  getFtsIndexSize: vi.fn(),
}));

const engineMock = vi.hoisted(() => ({
  getBackend: vi.fn(),
}));

vi.mock('../sqliteEngineHost.js', () => ({
  engine: engineMock,
}));

vi.mock('../../utils/logger/types.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logWarn: 'fn',
    logError: 'fn',
    ErrorCode: { STORAGE_WRITE_FAILURE: 'STORAGE_WRITE_FAILURE' },
  }),
);
vi.mock('../../utils/logger/core.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logWarn: 'fn',
    logError: 'fn',
    ErrorCode: { STORAGE_WRITE_FAILURE: 'STORAGE_WRITE_FAILURE' },
  }),
);
vi.mock('../../utils/logger/api.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logWarn: 'fn',
    logError: 'fn',
    ErrorCode: { STORAGE_WRITE_FAILURE: 'STORAGE_WRITE_FAILURE' },
  }),
);

beforeEach(() => {
  vi.clearAllMocks();
  engineMock.getBackend.mockResolvedValue(backend);
});

describe('dbMaintenance — wrapper delegation (re-audit 2026-08-02)', () => {
  it('purgeOldRecords forwards args and returns success', async () => {
    backend.purgeOldRecords.mockResolvedValue({ success: true, purged: 3 });
    const result = await purgeOldRecords(30, 500);
    expect(backend.purgeOldRecords).toHaveBeenCalledWith(30, 500);
    expect(result).toEqual({ success: true, purged: 3 });
  });

  it('purgeOldRecords propagates backend failure', async () => {
    backend.purgeOldRecords.mockResolvedValue({ success: false, error: 'boom' });
    const result = await purgeOldRecords();
    expect(result).toEqual({ success: false, error: 'boom' });
  });

  it('purgeContent forwards nullable args correctly', async () => {
    backend.purgeContent.mockResolvedValue({ success: true, purged: 2 });
    const result = await purgeContent(null, 1000, false);
    expect(backend.purgeContent).toHaveBeenCalledWith(undefined, 1000, false);
    expect(result).toEqual({ success: true, purged: 2 });
  });

  it('backupBegin fails closed on a non-OPFS backend without touching it', async () => {
    backend.backupBegin = vi.fn();
    const result = await backupBegin();
    expect(result).toEqual({ success: false, error: 'Binary backup requires OPFS storage.' });
    expect(backend.backupBegin).not.toHaveBeenCalled();
  });

  it('backupBegin delegates to the OPFS worker on an OPFS backend', async () => {
    const { OpfsWorkerBackend } = await import('../OpfsWorkerBackend.js');
    const proxy = vi.fn(async () => ({ stagingName: 's.db', totalBytes: 3 }));
    const opfs = new OpfsWorkerBackend({ tryOpfsProxy: proxy } as never);
    engineMock.getBackend.mockResolvedValueOnce(opfs as never);
    const result = await backupBegin();
    expect(result).toEqual({ success: true, stagingName: 's.db', totalBytes: 3 });
    expect(proxy).toHaveBeenCalledWith('STAGE_BACKUP_BEGIN', undefined);
  });

  it('backupChunk forwards staging/offset/length and returns bytes', async () => {
    const { OpfsWorkerBackend } = await import('../OpfsWorkerBackend.js');
    const data = new Uint8Array([1, 2, 3]);
    // Contract-derived fake (PBI 2026-12-06-05, Wave 0): the fake worker
    // answer is annotated with the shared StageBackupChunkResult contract,
    // so a worker-side shape change breaks this mock loudly instead of
    // shipping mock drift (cf. the 2026-12-07 empty-chunk incident).
    const proxy = vi.fn(async (): Promise<import('../opfsWorker/types.js').StageBackupChunkResult> => ({ data }));
    const opfs = new OpfsWorkerBackend({ tryOpfsProxy: proxy } as never);
    engineMock.getBackend.mockResolvedValueOnce(opfs as never);
    const result = await backupChunk('s.db', 0, 8);
    expect(result).toEqual({ success: true, data });
    expect(proxy).toHaveBeenCalledWith('STAGE_BACKUP_CHUNK', { stagingName: 's.db', offset: 0, length: 8 });
  });

  it('backupFinish and backupAbort forward the staging name', async () => {
    const { OpfsWorkerBackend } = await import('../OpfsWorkerBackend.js');
    const proxy = vi.fn(async () => ({}));
    const opfs = new OpfsWorkerBackend({ tryOpfsProxy: proxy } as never);
    engineMock.getBackend.mockResolvedValueOnce(opfs as never);
    expect(await backupFinish('s.db', 10)).toEqual({ success: true });
    engineMock.getBackend.mockResolvedValueOnce(opfs as never);
    expect(await backupAbort('s.db')).toEqual({ success: true });
  });

  it('sqliteHealthCheck returns true when the backend health check succeeds', async () => {
    backend.healthCheck.mockResolvedValue({ success: true });
    const result = await sqliteHealthCheck();
    expect(result).toBe(true);
  });

  it('sqliteHealthCheck returns false when the backend health check fails', async () => {
    backend.healthCheck.mockResolvedValue({ success: false });
    const result = await sqliteHealthCheck();
    expect(result).toBe(false);
  });
});
