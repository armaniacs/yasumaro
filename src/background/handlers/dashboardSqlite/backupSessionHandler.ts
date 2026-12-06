/**
 * backupSessionHandler.ts
 * Service-Worker-side handler for the chunked backup-download session
 * subtypes (backup_begin / backup_chunk / backup_finish / backup_abort)
 * (PBI 2026-12-02-03).
 *
 * Mirrors restoreSessionHandler.ts: the actual work happens in the offscreen
 * document / OPFS worker, where the backup staging registry and the staging
 * copy live. This handler validates the payload shape (single interpreter
 * via evaluateSubtypeSpec, so a direct call without the envelope gate still
 * rejects before deps), delegates to the client-backed backup deps, and
 * forwards the failure reason.
 *
 * Statelessness pin: the staging name is issued by the worker and travels
 * on every call — nothing session-shaped is held here, so an MV3 service
 * worker restart mid-session degrades to per-request failures instead of
 * losing a hidden cursor.
 */

import type { DashboardSqliteRequest } from '../../../messaging/dashboardSqliteProtocol.js';
import type { DepsResult, BackupSessionDeps } from './deps.js';
import { toFailure } from './deps.js';
import { evaluateSubtypeSpec } from '../../../messaging/validators.js';
import { logInfo, logWarn } from '../../../utils/logger/api.js';

/** Subtypes this handler owns. The router partitions on this set. */
export const BACKUP_SESSION_SUBTYPES: ReadonlySet<DashboardSqliteRequest['subtype']> = new Set([
  'backup_begin',
  'backup_chunk',
  'backup_finish',
  'backup_abort',
]);

/** Deps the backup session group needs (subset view over the full union). */
export type BackupSessionHandlerDeps = BackupSessionDeps;

export function createBackupSessionHandler(deps: BackupSessionHandlerDeps) {
  return async (payload: DashboardSqliteRequest): Promise<unknown> => {
    const invalid = evaluateSubtypeSpec(payload.subtype, payload);
    if (invalid !== null) {
      return { success: false, error: invalid };
    }

    let result: DepsResult<unknown>;
    switch (payload.subtype) {
      case 'backup_begin': {
        const began = await deps.backupBegin();
        if (!began.success) {
          void logWarn('backupSession: backup_begin failed', {
            error: began.error,
          });
          return toFailure(began);
        }
        void logInfo('backupSession: backup_begin accepted', {
          stagingName: began.data.stagingName,
          totalBytes: began.data.totalBytes,
        });
        return { success: true, ...began.data };
      }
      case 'backup_chunk':
        result = await deps.backupChunk(payload.stagingName, payload.offset, payload.length);
        if (!result.success) {
          void logWarn('backupSession: backup_chunk failed', {
            stagingName: payload.stagingName,
            offset: payload.offset,
            error: result.error,
          });
          return toFailure(result);
        }
        return { success: true, data: result.data };
      case 'backup_finish':
        result = await deps.backupFinish(payload.stagingName, payload.totalBytes);
        if (!result.success) {
          void logWarn('backupSession: backup_finish rejected', {
            stagingName: payload.stagingName,
            totalBytes: payload.totalBytes,
            error: result.error,
          });
          return toFailure(result);
        }
        void logInfo('backupSession: backup_finish applied', {
          stagingName: payload.stagingName,
          totalBytes: payload.totalBytes,
        });
        return { success: true };
      case 'backup_abort':
        result = await deps.backupAbort(payload.stagingName);
        if (!result.success) {
          void logWarn('backupSession: backup_abort failed', {
            stagingName: payload.stagingName,
            error: result.error,
          });
          return toFailure(result);
        }
        void logInfo('backupSession: backup_abort done', { stagingName: payload.stagingName });
        return { success: true };
      default:
        return { success: false, error: `Unknown subtype: ${String((payload as { subtype?: unknown }).subtype)}` };
    }
  };
}
