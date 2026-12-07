/**
 * types.ts
 * Shared type definitions for the OPFS Worker message protocol.
 * Discriminated unions replace the old `type: string` for compile-time safety.
 */

import type { StorageQuery } from '../../utils/sqlite-types.js';
import type { SqliteValue } from '../sqliteEngine.js';

// ---------------------------------------------------------------------------
// Message type constants
// ---------------------------------------------------------------------------

export const WORKER_MESSAGE_TYPES = [
  'INIT',
  'INSERT',
  'QUERY',
  'SEARCH',
  'UPDATE',
  'DELETE',
  'TOGGLE_STAR',
  'GET_COUNT',
  'STATUS',
  'PURGE',
  'CONTENT_PURGE',
  'CLEAR_ALL',
  'SERIALIZE',
  'STAGE_RESTORE_BEGIN',
  'STAGE_RESTORE_APPEND',
  'STAGE_RESTORE_COMMIT',
  'STAGE_RESTORE_ABORT',
  'STAGE_BACKUP_BEGIN',
  'STAGE_BACKUP_CHUNK',
  'STAGE_BACKUP_FINISH',
  'STAGE_BACKUP_ABORT',
  'FTS_INDEX_SIZE',
  'INSERT_BATCH',
  'HEALTH_CHECK',
  'AUDIT_LOG_INSERT',
  'AUDIT_LOG_QUERY',
  'AUDIT_LOG_PURGE',
  'ARCHIVE_PREVIEW',
  'ARCHIVE_CREATE',
  'ARCHIVE_CLEANUP',
  'ARCHIVE_EXPORT',
  'ARCHIVE_PREPARE_INCOMING',
  'ARCHIVE_RESTORE_PREVIEW',
  'ARCHIVE_RESTORE',
  'ARCHIVE_DELETE_BY_STAGING',
  'ARCHIVE_OPEN',
  'ARCHIVE_QUERY',
  'ARCHIVE_UPDATE',
  'ARCHIVE_SAVE',
  'ARCHIVE_CLOSE',
  'ARCHIVE_STATUS',
  'ARCHIVE_DISCARD',
  'ARCHIVE_SWEEP',
] as const;

export type WorkerMessageType = typeof WORKER_MESSAGE_TYPES[number];

// ---------------------------------------------------------------------------
// Payload types
// ---------------------------------------------------------------------------

export type QueryPayload = StorageQuery;

export type SearchPayload = StorageQuery;

export interface AuditLogQueryPayload {
  limit?: number;
  offset?: number;
}

export interface AuditLogPurgePayload {
  retentionDays?: number;
}

export interface PurgePayload {
  retentionDays: number;
  maxRecords: number;
}

export interface ContentPurgePayload {
  retentionDays?: number | null;
  maxRecords?: number | null;
  includeStarred?: boolean | null;
}

export interface UpdatePayload {
  id: number;
  changes: Record<string, SqliteValue>;
}

export interface DeletePayload {
  id: number;
}

export interface StageRestoreBeginPayload {
  totalBytes: number;
  totalChunks: number;
}

export interface StageRestoreAppendPayload {
  stagingName: string;
  offset: number;
  data: Uint8Array;
}

export interface StageRestoreCommitPayload {
  stagingName: string;
  totalBytes: number;
}

export interface StageRestoreAbortPayload {
  stagingName: string;
}

// ---------------------------------------------------------------------------
// Backup-download staging session (PBI 2026-12-02-03)
//
// Download direction: the worker stages a copy of the live DB at begin and
// serves capped slices. STAGE_BACKUP_BEGIN takes the dashboard's chunk
// length (validated against MAX_ARCHIVE_EXPORT_CHUNK_BYTES, same cap as the
// archive_export download path) and returns the staging name plus totals so
// the dashboard can loop without a separate size probe.
// ---------------------------------------------------------------------------

export interface StageBackupBeginPayload {
  // No payload: the worker stages a copy of the live DB and reports its size.
}

export interface StageBackupChunkPayload {
  stagingName: string;
  offset: number;
  length: number;
}

export interface StageBackupFinishPayload {
  stagingName: string;
  totalBytes: number;
}

export interface StageBackupAbortPayload {
  stagingName: string;
}

/**
 * Worker-side result shapes for the backup-download session
 * (PBI 2026-12-06-05, Wave 0: contract-derived seam).
 *
 * These name the wire contract once so both sides of the untyped worker
 * boundary stay pinned to it: the worker handlers declare these as their
 * return types, and OpfsWorkerBackend declares them as its `callWorkerOk`
 * expectation. A shape change on either side is a type error here, not a
 * silent runtime mismatch (cf. the 2026-12-07 backupChunk incident, where
 * the backend expected a bare Uint8Array while the worker returned
 * `{ data }`, and only E2E caught the empty chunk).
 */
export interface StageBackupBeginResult {
  stagingName: string;
  totalBytes: number;
}

export interface StageBackupChunkResult {
  data: Uint8Array;
}

export interface AuditLogInsertPayload {
  provider: string;
  url: string;
  created_at: number;
}

export interface ArchivePreviewPayload {
  cutoffDate: string;
  cutoffMs: number;
  includeDeleted: boolean;
}

export interface ArchiveCreatePayload {
  cutoffDate: string;
  cutoffMs: number;
  includeDeleted: boolean;
  yasumaroVersion: string;
}

export interface ArchiveExportPayload {
  stagingName: string;
  offset: number;
  length: number;
}

export interface ArchiveRestorePreviewPayload {
  stagingName: string;
}

export interface ArchiveRestorePayload {
  stagingName: string;
}

export interface ArchiveOpenPayload {
  stagingName: string;
}

export interface ArchiveQueryPayload {
  stagingName: string;
  query: string;
  limit: number;
  offset: number;
}

export interface ArchiveUpdatePayload {
  stagingName: string;
  id: number;
  changes: Record<string, unknown>;
}

export interface ArchiveSavePayload {
  stagingName: string;
}

export interface ArchiveClosePayload {
  stagingName: string;
}

// ---------------------------------------------------------------------------
// Request / Response messages
// ---------------------------------------------------------------------------

export interface WorkerRequestMessage {
  id: number;
  type: WorkerMessageType;
  payload: unknown;
}

export interface WorkerResponseMessage {
  id: number;
  success: boolean;
  result?: unknown;
  error?: string;
}

/**
 * Log relay message posted to the parent offscreen document, distinguished
 * from WorkerResponseMessage by the __log marker. This Worker has no chrome.*
 * access, so sqliteEngineContext.ts's worker.onmessage handler forwards
 * these to the Service Worker (or logs them directly, since it runs in the
 * offscreen document and can import ../utils/logger.js).
 */
export interface WorkerLogMessage {
  __log: true;
  level: 'warn' | 'error' | 'info';
  message: string;
  details?: Record<string, unknown>;
}
