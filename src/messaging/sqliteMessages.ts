/**
 * SW↔offscreen 間の SQLite メッセージ型の単一ソース。
 * src/background/sqliteClient.ts (送信側) と src/offscreen/offscreen.ts (受信側)
 * の両方がこの discriminated union を参照する。
 *
 * スコープ: SW↔offscreen 間のみ。offscreen↔Worker 間（opfsWorker.ts の
 * Worker.postMessage 通信）は offscreen.ts に閉じた実装詳細であり、
 * 意図的にこの型定義の対象外としている（PBI: 2026-07-16-05）。
 */

import type { QueryOptions } from '../utils/sqlite-types.js';

export type SqliteMessage =
  | { type: 'SQLITE_HEALTH_CHECK'; payload?: never; traceId?: string }
  | { type: 'SQLITE_INIT'; payload?: never; traceId?: string }
  | { type: 'SQLITE_INSERT'; payload: Record<string, unknown>; traceId?: string }
  | { type: 'SQLITE_INSERT_BATCH'; payload: { records: Record<string, unknown>[] }; traceId?: string }
  | { type: 'SQLITE_QUERY'; payload?: Partial<QueryOptions>; traceId?: string }
  | { type: 'SQLITE_AUDIT_LOG_INSERT'; payload: { provider: string; url: string; created_at: number }; traceId?: string }
  | { type: 'SQLITE_AUDIT_LOG_QUERY'; payload?: { limit?: number; offset?: number }; traceId?: string }
  | { type: 'SQLITE_AUDIT_LOG_PURGE'; payload?: { retentionDays?: number }; traceId?: string }
  | { type: 'SQLITE_SEARCH'; payload: { query: string; limit?: number; offset?: number; orderBy?: 'rank' | 'created_at'; orderDir?: 'ASC' | 'DESC' }; traceId?: string }
  | { type: 'SQLITE_UPDATE'; payload: { id: number } & Partial<Record<string, unknown>>; traceId?: string }
  | { type: 'SQLITE_DELETE'; payload: { id: number }; traceId?: string }
  | { type: 'SQLITE_TOGGLE_STAR'; payload: { id: number }; traceId?: string }
  | { type: 'SQLITE_COUNT'; payload?: never; traceId?: string }
  | { type: 'SQLITE_STATUS'; payload?: never; traceId?: string }
  | { type: 'SQLITE_CLEAR_ALL'; payload?: never; traceId?: string }
  | { type: 'SQLITE_BACKUP_BEGIN'; payload?: never; traceId?: string }
  | { type: 'SQLITE_BACKUP_CHUNK'; payload: { stagingName: string; offset: number; length: number }; traceId?: string }
  | { type: 'SQLITE_BACKUP_FINISH'; payload: { stagingName: string; totalBytes: number }; traceId?: string }
  | { type: 'SQLITE_BACKUP_ABORT'; payload: { stagingName: string }; traceId?: string }
  | { type: 'SQLITE_RESTORE_BEGIN'; payload: { totalBytes: number; totalChunks: number }; traceId?: string }
  | { type: 'SQLITE_RESTORE_APPEND'; payload: { stagingName: string; offset: number; data: string }; traceId?: string }
  | { type: 'SQLITE_RESTORE_COMMIT'; payload: { stagingName: string; totalBytes: number }; traceId?: string }
  | { type: 'SQLITE_RESTORE_ABORT'; payload: { stagingName: string }; traceId?: string }
  | { type: 'SQLITE_PURGE'; payload?: { retentionDays?: number; maxRecords?: number }; traceId?: string }
  | { type: 'CONTENT_PURGE'; payload?: { retentionDays?: number; maxRecords?: number; includeStarred?: boolean }; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_PREVIEW'; payload: { cutoffDate: string; cutoffMs: number; includeDeleted: boolean }; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_CREATE'; payload: { cutoffDate: string; cutoffMs: number; includeDeleted: boolean; yasumaroVersion: string }; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_CLEANUP'; payload?: never; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_EXPORT'; payload: { stagingName: string; offset: number; length: number }; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_PREPARE_INCOMING'; payload?: never; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_RESTORE_PREVIEW'; payload: { stagingName: string }; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_RESTORE'; payload: { stagingName: string }; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_DELETE_BY_STAGING'; payload: { stagingName: string }; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_OPEN'; payload: { stagingName: string }; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_QUERY'; payload: { stagingName: string; query: string; limit: number; offset: number }; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_UPDATE'; payload: { stagingName: string; id: number; changes: Record<string, unknown> }; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_SAVE'; payload: { stagingName: string }; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_CLOSE'; payload: { stagingName: string }; traceId?: string }
  | { type: 'SQLITE_ARCHIVE_STATUS'; payload?: never; traceId?: string };

/**
 * SqliteMessage として扱う type の一覧。offscreen.ts の送信元検証で使用する。
 *
 * This array is the single source: SqliteMessageType is derived from it.
 * The reverse direction is impossible — types are erased at runtime and the
 * sender check needs actual values — so the array is what gets written by
 * hand, and the union below is checked against it rather than duplicating it.
 */
export const SQLITE_MESSAGE_TYPES = [
  'SQLITE_HEALTH_CHECK',
  'SQLITE_INIT',
  'SQLITE_INSERT',
  'SQLITE_INSERT_BATCH',
  'SQLITE_QUERY',
  'SQLITE_AUDIT_LOG_INSERT',
  'SQLITE_AUDIT_LOG_QUERY',
  'SQLITE_AUDIT_LOG_PURGE',
  'SQLITE_SEARCH',
  'SQLITE_UPDATE',
  'SQLITE_DELETE',
  'SQLITE_TOGGLE_STAR',
  'SQLITE_COUNT',
  'SQLITE_STATUS',
  'SQLITE_CLEAR_ALL',
  'SQLITE_BACKUP_BEGIN',
  'SQLITE_BACKUP_CHUNK',
  'SQLITE_BACKUP_FINISH',
  'SQLITE_BACKUP_ABORT',
  'SQLITE_RESTORE_BEGIN',
  'SQLITE_RESTORE_APPEND',
  'SQLITE_RESTORE_COMMIT',
  'SQLITE_RESTORE_ABORT',
  'SQLITE_PURGE',
  'CONTENT_PURGE',
  'SQLITE_ARCHIVE_PREVIEW',
  'SQLITE_ARCHIVE_CREATE',
  'SQLITE_ARCHIVE_CLEANUP',
  'SQLITE_ARCHIVE_EXPORT',
  'SQLITE_ARCHIVE_PREPARE_INCOMING',
  'SQLITE_ARCHIVE_RESTORE_PREVIEW',
  'SQLITE_ARCHIVE_RESTORE',
  'SQLITE_ARCHIVE_DELETE_BY_STAGING',
  'SQLITE_ARCHIVE_OPEN',
  'SQLITE_ARCHIVE_QUERY',
  'SQLITE_ARCHIVE_UPDATE',
  'SQLITE_ARCHIVE_SAVE',
  'SQLITE_ARCHIVE_CLOSE',
  'SQLITE_ARCHIVE_STATUS',
] as const;

export type SqliteMessageType = typeof SQLITE_MESSAGE_TYPES[number];

/**
 * Fails to compile when the union and the array drift apart in either
 * direction: a variant whose type is absent from the array (offscreen.ts
 * would reject that message at runtime), or an array entry with no variant
 * (a type nothing can actually construct).
 */
type _UnionCoversArray = SqliteMessageType extends SqliteMessage['type'] ? true : never;
type _ArrayCoversUnion = SqliteMessage['type'] extends SqliteMessageType ? true : never;
const _assertUnionCoversArray: _UnionCoversArray = true;
const _assertArrayCoversUnion: _ArrayCoversUnion = true;
void _assertUnionCoversArray;
void _assertArrayCoversUnion;

/** message.type が SqliteMessage の既知の type と一致するか判定する型ガード。 */
export function isSqliteMessageType(type: unknown): type is SqliteMessageType {
  return typeof type === 'string' && (SQLITE_MESSAGE_TYPES as readonly string[]).includes(type);
}

// ============================================================================
// Typed response surface (PBI-04)
//
// The offscreen document returns a discriminated shape per operation. Centralizing
// these types here (the single source for the SW↔offscreen protocol) lets the
// Service Worker's SqliteClient decode responses without the loose
// `[key: string]: unknown` bag it previously re-derived in every call site.
// ============================================================================

/** The failure shape every operation can return. */
export type OffscreenFailure = { success: false; error: string };

/** Health check / init: success is a boolean, not a discriminant. */
export type OffscreenHealthResponse =
  | { success: boolean; initialized?: boolean }
  | OffscreenFailure;

/** INSERT / AUDIT_LOG_INSERT: returns the new row id. */
export type OffscreenInsertResponse = { success: true; id: number } | OffscreenFailure;

/** INSERT_BATCH / COUNT: returns a count. INSERT_BATCH additionally reports
 * the duplicate-skip count (PBI 2026-09-11-07). */
export type OffscreenCountResponse =
  | { success: true; count: number; inserted?: number; skipped?: number }
  | OffscreenFailure;

/** QUERY / SEARCH / AUDIT_LOG_QUERY: returns rows + total. */
export type OffscreenQueryResponse = {
  success: true;
  rows: unknown[];
  total: number;
} | OffscreenFailure;

/** UPDATE / DELETE / CLEAR_ALL: success with no payload. */
export type OffscreenWriteResponse = { success: true } | OffscreenFailure;

/** RESTORE_BEGIN: the worker-issued staging name for the incoming DB. */
export type OffscreenRestoreBeginResponse = { success: true; stagingName: string } | OffscreenFailure;

/** RESTORE_APPEND: bytes actually written at the offset. */
export type OffscreenRestoreAppendResponse = { success: true; written: number } | OffscreenFailure;

/** RESTORE_ABORT: cleanup acknowledged. */
export type OffscreenRestoreAbortResponse = { success: true } | OffscreenFailure;

/** BACKUP_BEGIN: the worker-issued staging name plus the staged total. */
export type OffscreenBackupBeginResponse = { success: true; stagingName: string; totalBytes: number } | OffscreenFailure;

/** TOGGLE_STAR: returns the new star state. */
export type OffscreenToggleStarResponse = { success: true; is_starred: number } | OffscreenFailure;

// ============================================================================
// Legacy storage locations (PBI 2026-09-11-06) — pre-migration names that must
// never change. Single source for the offscreen probes, the migration readers,
// and the diagnostics labels; previously re-declared in 4 files with a
// comment-enforced "must match" contract.
// ============================================================================

export const LEGACY_OPFS_POOL_DIR = 'yasumaro-opfs';
export const LEGACY_OPFS_DB_FILENAME = 'yasumaro.db';
export const LEGACY_IDB_NAME = 'idb-batch-atomic';

/** STATUS: diagnostic info, present even on a partially-initialized DB. */
export type OffscreenStatusResponse = {
  success: true;
  initialized: boolean;
  path: string;
  fallback: boolean;
  fts5?: boolean;
  initError?: string;
  compileOptions?: string[];
  compileOptionsSource?: 'opfs-worker' | 'idb' | 'fallback';
  opfsMigrationV2Done?: boolean;
  opfsMigrationV2LastAttemptedAt?: string | null;
  opfsMigrationV2CompletedAt?: string | null;
  opfsMigrationV2RecordCount?: number | null;
  idbMigrationV2Done?: boolean;
  opfsLegacyDbPath?: string | null;
  idbLegacyDbName?: string | null;
} | OffscreenFailure;

export type OffscreenStatusData = Extract<OffscreenStatusResponse, { success: true }>;

/**
 * Single field list for every STATUS enrichment beyond the universal base
 * (initialized / path / fallback) — PBI 2026-09-11-03 (round 5). All hops
 * derive from this type:
 * - producer: `src/offscreen/sqliteStatus.ts` (collectMigrationExtras)
 * - gateway: `offscreenGateway.status()` pick (derived via pickStatusExtras)
 * - validator: `decodeStatusExtras` (decoder table keyed by this type)
 * - dashboard: `getSqliteStatus` return type
 * Adding a field here forces each hop to compile-time acknowledge it — the
 * silent-drop class from the round-4 fix is gone.
 */
export type SqliteStatusExtras = {
  fts5?: boolean;
  initError?: string;
  compileOptions?: string[];
  compileOptionsSource?: 'opfs-worker' | 'idb' | 'fallback';
  opfsMigrationV2Done?: boolean;
  opfsMigrationV2LastAttemptedAt?: string | null;
  opfsMigrationV2CompletedAt?: string | null;
  opfsMigrationV2RecordCount?: number | null;
  idbMigrationV2Done?: boolean;
  opfsLegacyDbPath?: string | null;
  idbLegacyDbName?: string | null;
};

/** Dashboard-facing STATUS shape (base + extras). fts5 is guaranteed present
 * at this hop (requiredBoolean in the decode) — backend shapes carry it
 * optional via SqliteStatusExtras. */
export type SqliteStatusResult = {
  initialized: boolean;
  fallback: boolean;
  path: string;
  fts5: boolean;
} & Omit<SqliteStatusExtras, 'fts5'>;


/** EXPORT / BACKUP: binary data as a JSON-safe number array. */
export type OffscreenBinaryResponse = { success: true; data: string } | OffscreenFailure;

/** PURGE: number of records removed. */
export type OffscreenPurgeResponse = { success: true; purged: number } | OffscreenFailure;

/** CONTENT_PURGE: removed count plus whether any were skipped. */
export type OffscreenContentPurgeResponse = { success: true; purged: number } | OffscreenFailure;

// ============================================================================
// Archive (PBI 2026-09-06-02) — preview / create / cleanup / chunked export
// ============================================================================

/** Preview: what archive_create would collect for the chosen boundary. */
export interface ArchivePreviewData {
  total: number;
  starred: number;
  deleted: number;
  oldest: number | null;
  newest: number | null;
  includeDeleted: boolean;
}

/** Create: the staging file name (registered) and how many rows it holds. */
export interface ArchiveCreateData {
  stagingName: string;
  recordCount: number;
}

export type OffscreenArchivePreviewResponse =
  | { success: true; preview: ArchivePreviewData }
  | OffscreenFailure;

export type OffscreenArchiveCreateResponse =
  | { success: true; stagingName: string; recordCount: number }
  | OffscreenFailure;

export type OffscreenArchiveCleanupResponse =
  | { success: true; removed: string[] }
  | OffscreenFailure;

/** Chunked export of a staging file (base64-ready number[] per hop). */
export interface ArchiveExportData {
  chunk: number[];
  nextOffset: number;
  total: number;
  done: boolean;
}
export type OffscreenArchiveExportResponse =
  | { success: true; chunk: number[]; nextOffset: number; total: number; done: boolean }
  | OffscreenFailure;

/** Restore preview: validated staging meta surfaced to the confirm dialog. */
export interface ArchiveRestorePreviewData {
  recordCount: number;
  cutoffDate: string;
  cutoffMs: number;
  includeDeleted: boolean;
  oldest: number | null;
  newest: number | null;
}

/** Restore: per-row counts. `skippedInvalid` covers CHECK/type violations
 * caught by the row-level error handler. */
export interface ArchiveRestoreData {
  restored: number;
  restoredDeleted: number;
  skipped: number;
  skippedInvalid: number;
}

export type OffscreenArchivePrepareIncomingResponse =
  | { success: true; stagingName: string }
  | OffscreenFailure;

export type OffscreenArchiveRestorePreviewResponse =
  | { success: true; preview: ArchiveRestorePreviewData }
  | OffscreenFailure;

export type OffscreenArchiveRestoreResponse =
  | { success: true; restored: number; restoredDeleted: number; skipped: number; skippedInvalid: number }
  | OffscreenFailure;

/** Temp-open session (PBI 2026-09-06-05): archive row for the editable list. */
export interface ArchiveSessionRow {
  id: number;
  url: string;
  title: string | null;
  summary: string | null;
  tags: string | null;
  created_at: number;
  is_starred: number;
}

export interface ArchiveSessionStatusData {
  open: boolean;
  stagingName: string | null;
  dirty: boolean;
}

export type OffscreenArchiveOpenResponse = { success: true } | OffscreenFailure;
export type OffscreenArchiveQueryResponse =
  | { success: true; rows: ArchiveSessionRow[]; total: number }
  | OffscreenFailure;
export type OffscreenArchiveUpdateResponse = { success: true; dirty: boolean } | OffscreenFailure;
export type OffscreenArchiveSaveResponse = { success: true; dirty: boolean } | OffscreenFailure;
export type OffscreenArchiveCloseResponse = { success: true; dirty: boolean } | OffscreenFailure;
export type OffscreenArchiveStatusResponse =
  | { success: true; status: ArchiveSessionStatusData }
  | OffscreenFailure;

/** Phase B (PBI 2026-09-06-04): main-DB deletion outcome. */
export interface ArchivePurgeData {
  deleted: number;
  remaining: number;
  freelistBefore: number;
  freelistAfter: number;
  vacuumOk: boolean;
}

export type OffscreenArchivePurgeResponse =
  | { success: true; deleted: number; remaining: number; freelistBefore: number; freelistAfter: number; vacuumOk: boolean }
  | OffscreenFailure;

/** Every response the offscreen document can send back to the Service Worker. */
export type OffscreenResponse =
  | OffscreenHealthResponse
  | OffscreenInsertResponse
  | OffscreenCountResponse
  | OffscreenQueryResponse
  | OffscreenWriteResponse
  | OffscreenToggleStarResponse
  | OffscreenStatusResponse
  | OffscreenBinaryResponse
  | OffscreenRestoreBeginResponse
  | OffscreenRestoreAppendResponse
  | OffscreenRestoreAbortResponse
  | OffscreenBackupBeginResponse
  | OffscreenPurgeResponse
  | OffscreenContentPurgeResponse
  | OffscreenArchivePreviewResponse
  | OffscreenArchiveCreateResponse
  | OffscreenArchiveCleanupResponse
  | OffscreenArchiveExportResponse
  | OffscreenArchivePrepareIncomingResponse
  | OffscreenArchiveRestorePreviewResponse
  | OffscreenArchiveRestoreResponse
  | OffscreenArchivePurgeResponse
  // PBI 2026-09-11-03 (round 5): archive session responses were sendable but
  // missing here — an exhaustive switch over OffscreenResponse silently
  // excluded real traffic.
  | OffscreenArchiveOpenResponse
  | OffscreenArchiveQueryResponse
  | OffscreenArchiveUpdateResponse
  | OffscreenArchiveSaveResponse
  | OffscreenArchiveCloseResponse
  | OffscreenArchiveStatusResponse;
