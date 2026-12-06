/**
 * backupStagingTransport.ts
 * Dedicated seam for the 4 chunked backup-download staging operations
 * (begin/chunk/finish/abort) (PBI 2026-12-02-03).
 *
 * Mirrors restoreStagingTransport.ts: these live outside StorageBackend's
 * facets, applying the archive precedent (archiveStaging.ts):
 *
 * - `BackupStagingTransport` is the interface OpfsWorkerBackend implements.
 * - `supportsBackupStaging()` narrows a StorageBackend to it.
 * - Non-OPFS backends expose NO backup staging methods; the delegation in
 *   recordsRepo fails closed with BINARY_BACKUP_UNSUPPORTED_ERROR — the
 *   same error the former per-adapter backupDb stubs returned, so the
 *   non-OPFS contract wording is unchanged.
 *
 * Invariant (do not break):
 * - The fail-closed response on IDB/fallback is byte-identical to the old
 *   backupDb stub error. The download session itself is OPFS-only.
 */

import type {
  BackendOrError,
  MutationResult,
  StorageBackend,
} from './StorageBackend.js';
import type {
  BackupBeginResult,
  BackupChunkResult,
} from '../messaging/sqliteRpcClient.js';
import { OpfsWorkerBackend } from './OpfsWorkerBackend.js';

/**
 * Chunked backup-download session. begin stages a copy of the live DB and
 * issues a registered `backup_outgoing_` staging name plus totals; chunk
 * reads one capped slice; finish cross-checks the size and frees staging;
 * abort frees staging. The staging name travels with every call — no
 * session state lives in callers or the backend.
 */
export interface BackupStagingTransport {
  backupBegin(): Promise<BackendOrError<BackupBeginResult>>;
  backupChunk(stagingName: string, offset: number, length: number): Promise<BackendOrError<BackupChunkResult>>;
  backupFinish(stagingName: string, totalBytes: number): Promise<BackendOrError<MutationResult>>;
  backupAbort(stagingName: string): Promise<BackendOrError<MutationResult>>;
}

/**
 * Narrow a StorageBackend to BackupStagingTransport. A single rule —
 * `b instanceof OpfsWorkerBackend` — following the archive/restore
 * precedent's one-owner capability check: OpfsWorkerBackend implements the
 * whole interface, the other adapters implement none of it.
 */
export function supportsBackupStaging(
  backend: StorageBackend,
): backend is StorageBackend & BackupStagingTransport {
  return backend instanceof OpfsWorkerBackend;
}
