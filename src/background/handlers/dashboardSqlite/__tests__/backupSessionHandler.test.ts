import { describe, it, expect, vi } from 'vitest';
import { createBackupSessionHandler, BACKUP_SESSION_SUBTYPES } from '../backupSessionHandler.js';
import type { BackupSessionDeps } from '../deps.js';
import type { DashboardSqliteRequest } from '../../../../messaging/dashboardSqliteProtocol.js';
import { ALL_DASHBOARD_SQLITE_SUBTYPES } from '../../../../messaging/sqliteOperationSecurity.js';
import { READ_ONLY_SUBTYPES } from '../readOnlyHandler.js';
import { CORE_CRUD_SUBTYPES } from '../coreCrudHandler.js';
import { MAINTENANCE_BATCH_SUBTYPES } from '../maintenanceBatchHandler.js';
import { RESTORE_SESSION_SUBTYPES } from '../restoreSessionHandler.js';
import { ARCHIVE_SUBTYPES } from '../archiveHandler.js';

const STAGING = 'backup_outgoing_3f2504e0-4f89-41d3-9a0c-0305e82c3301.db';

function makeDeps(): BackupSessionDeps {
  return {
    backupBegin: vi.fn(async () => ({ success: true as const, data: { stagingName: STAGING, totalBytes: 3 } })),
    backupChunk: vi.fn(async (_stagingName: string, _offset: number, _length: number) => ({ success: true as const, data: 'AQID' })),
    backupFinish: vi.fn(async (_stagingName: string, _totalBytes: number) => ({ success: true as const, data: undefined })),
    backupAbort: vi.fn(async (_stagingName: string) => ({ success: true as const, data: undefined })),
  };
}

describe('backupSessionHandler', () => {
  it('delegates backup_begin with no payload and projects the staging totals', async () => {
    const deps = makeDeps();
    const handler = createBackupSessionHandler(deps);
    const result = await handler({ subtype: 'backup_begin' } as DashboardSqliteRequest);
    expect(deps.backupBegin).toHaveBeenCalledWith();
    expect(result).toEqual({ success: true, stagingName: STAGING, totalBytes: 3 });
  });

  it('delegates backup_chunk with staging/offset/length and passes the base64 data through', async () => {
    const deps = makeDeps();
    const handler = createBackupSessionHandler(deps);
    const result = await handler({ subtype: 'backup_chunk', stagingName: STAGING, offset: 0, length: 8 } as DashboardSqliteRequest);
    expect(deps.backupChunk).toHaveBeenCalledWith(STAGING, 0, 8);
    expect(result).toEqual({ success: true, data: 'AQID' });
  });

  it('delegates backup_finish with the declared total', async () => {
    const deps = makeDeps();
    const handler = createBackupSessionHandler(deps);
    const result = await handler({ subtype: 'backup_finish', stagingName: STAGING, totalBytes: 3 } as DashboardSqliteRequest);
    expect(deps.backupFinish).toHaveBeenCalledWith(STAGING, 3);
    expect(result).toEqual({ success: true });
  });

  it('delegates backup_abort', async () => {
    const deps = makeDeps();
    const handler = createBackupSessionHandler(deps);
    const result = await handler({ subtype: 'backup_abort', stagingName: STAGING } as DashboardSqliteRequest);
    expect(deps.backupAbort).toHaveBeenCalledWith(STAGING);
    expect(result).toEqual({ success: true });
  });

  it('forwards the failure reason', async () => {
    const deps = makeDeps();
    deps.backupFinish = vi.fn(async (_stagingName: string, _totalBytes: number) => ({
      success: false as const,
      error: { kind: 'unknown' as const, message: 'staged size mismatch', retriable: false },
    }));
    const handler = createBackupSessionHandler(deps);
    const result = await handler({ subtype: 'backup_finish', stagingName: STAGING, totalBytes: 3 } as DashboardSqliteRequest);
    expect(result).toEqual({ success: false, error: 'staged size mismatch', retriable: false });
  });

  it('rejects a malformed payload before deps (handler-entry spec gate)', async () => {
    const deps = makeDeps();
    const handler = createBackupSessionHandler(deps);
    const result = await handler({ subtype: 'backup_chunk', stagingName: 'yasumaro.db', offset: 0, length: 8 } as unknown as DashboardSqliteRequest);
    expect(result).toEqual({ success: false, error: expect.stringContaining('stagingName') });
    expect(deps.backupChunk).not.toHaveBeenCalled();
  });

  it('is stateless across calls: each request carries its own staging name', async () => {
    const deps = makeDeps();
    const handler = createBackupSessionHandler(deps);
    await handler({ subtype: 'backup_begin' } as DashboardSqliteRequest);
    await handler({ subtype: 'backup_chunk', stagingName: STAGING, offset: 0, length: 8 } as DashboardSqliteRequest);
    await handler({ subtype: 'backup_finish', stagingName: STAGING, totalBytes: 3 } as DashboardSqliteRequest);
    const calls = vi.mocked(deps.backupChunk).mock.calls;
    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toBe(STAGING);
  });
});

describe('backupSessionHandler — subtype partition', () => {
  it('owns exactly the four backup session subtypes', () => {
    expect([...BACKUP_SESSION_SUBTYPES].sort()).toEqual([
      'backup_abort', 'backup_begin', 'backup_chunk', 'backup_finish',
    ]);
  });

  it('the six handler groups partition the canonical subtype list with no overlap', () => {
    const groups = [READ_ONLY_SUBTYPES, CORE_CRUD_SUBTYPES, MAINTENANCE_BATCH_SUBTYPES, BACKUP_SESSION_SUBTYPES, RESTORE_SESSION_SUBTYPES, ARCHIVE_SUBTYPES];
    const all = groups.flatMap((g) => [...g]);
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(all)).toEqual(new Set(ALL_DASHBOARD_SQLITE_SUBTYPES));
  });
});
