/**
 * dashboardSqliteProtocol.ts
 * Discriminated-union payload/response types for the DASHBOARD_SQLITE
 * message channel between the dashboard (dashboardSqliteService.ts,
 * dashboard.ts) and the service worker (dashboardSqliteHandlers.ts).
 *
 * The subtype string is the discriminant. Adding a new subtype here forces
 * both the sender (payload shape) and the handler (switch-case narrowing)
 * to be updated in lockstep — previously each side only agreed by
 * convention, with `payload.x as T` casts hiding any mismatch.
 */

import type { AuditLogEntry, BrowsingLogEntry } from '../utils/sqlite-types.js';
import type { ArchivePreviewData, ArchiveRestorePreviewData, ArchiveSessionRow, ArchiveSessionStatusData } from './sqliteMessages.js';
import type { DashboardSqliteSubtype } from './sqliteOperationSecurity.js';

export type { DashboardSqliteSubtype } from './sqliteOperationSecurity.js';
export { TOKEN_REQUIRED_SUBTYPES } from './sqliteOperationSecurity.js';
export { MODAL_REQUIRED_SUBTYPES } from './sqliteOperationSecurity.js';

// ============================================================================
// Requests (subtype -> payload shape, excluding confirmToken which is
// injected by dashboardPreSendHook)
// ============================================================================

export type DashboardSqliteRequest =
  | { subtype: 'create_confirm_token'; action: string; id?: number }
  | {
       subtype: 'query';
      limit?: number;
      offset?: number;
      domain?: string;
      isStarred?: boolean;
      since?: number;
      until?: number;
      orderBy?: string;
      orderDir?: 'ASC' | 'DESC';
      tagFilter?: string;
      /** Targeted id lookup (PBI 2026-11-02-07 pin resolution): ids IN (...) + LIMIT/OFFSET. */
      ids?: number[];
    }
  | { subtype: 'search'; query: string; limit?: number; offset?: number; orderBy?: 'rank' | 'created_at'; orderDir?: 'ASC' | 'DESC'; tagFilter?: string; since?: number; until?: number }
  | { subtype: 'toggle_star'; id: number; confirmToken?: string }
  | { subtype: 'delete'; id: number; confirmToken?: string }
  | { subtype: 'update'; id: number; changes: Record<string, unknown>; confirmToken?: string }
  | { subtype: 'migrate'; confirmToken?: string }
  | { subtype: 'clear_all'; confirmToken?: string }
  | { subtype: 'get_count' }
  | { subtype: 'status' }
  | { subtype: 'cleanup_legacy'; confirmToken?: string }
  | { subtype: 'backfill_metadata'; confirmToken?: string }
  | { subtype: 'resync_legacy'; maxRecords?: number; confirmToken?: string }
  | { subtype: 'backup_begin'; confirmToken?: string }
  | { subtype: 'backup_chunk'; stagingName: string; offset: number; length: number; confirmToken?: string }
  | { subtype: 'backup_finish'; stagingName: string; totalBytes: number; confirmToken?: string }
  | { subtype: 'backup_abort'; stagingName: string; confirmToken?: string }
  | { subtype: 'restore_begin'; totalBytes: number; totalChunks: number; confirmToken?: string }
  | { subtype: 'restore_chunk'; stagingName: string; offset: number; data: string; confirmToken?: string }
  | { subtype: 'restore_commit'; stagingName: string; totalBytes: number; confirmToken?: string }
  | { subtype: 'restore_abort'; stagingName: string; confirmToken?: string }
  | {
      subtype: 'import';
      rows: Array<{
        url: string; title?: string; summary?: string; tags?: string;
        created_at: number; domain?: string; visit_duration?: number;
        scroll_ratio?: number; is_starred?: number; is_deleted?: number;
        /** Session trail (write-once; UPDATE cannot touch these). */
        nav_source_url?: string | null; search_query?: string | null;
      }>;
      confirmToken?: string;
    }
  | { subtype: 'append_to_obsidian'; ids: number[] }
  | { subtype: 'purge_now' }
  | { subtype: 'content_purge_now' }
  | { subtype: 'audit_log_query'; limit?: number; offset?: number }
  | { subtype: 'archive_preview'; cutoffDate: string; cutoffMs: number; includeDeleted: boolean }
  | { subtype: 'archive_create'; cutoffDate: string; cutoffMs: number; includeDeleted: boolean; yasumaroVersion: string; confirmToken?: string }
  | { subtype: 'archive_cleanup'; confirmToken?: string }
  | { subtype: 'archive_export'; stagingName: string; offset: number; length: number; confirmToken?: string }
  | { subtype: 'archive_prepare_incoming' }
  | { subtype: 'archive_restore_preview'; stagingName: string }
  | { subtype: 'archive_restore'; stagingName: string; confirmToken?: string }
  | { subtype: 'archive_delete_by_staging'; stagingName: string; confirmToken?: string }
  | { subtype: 'archive_open'; stagingName: string }
  | { subtype: 'archive_query'; stagingName: string; query: string; limit: number; offset: number }
  | { subtype: 'archive_update'; stagingName: string; id: number; changes: Record<string, unknown> }
  | { subtype: 'archive_save'; stagingName: string }
  | { subtype: 'archive_close'; stagingName: string }
  | { subtype: 'archive_status' };

/**
 * Compile-time guard that every subtype in the request union also exists in the
 * canonical `ALL_DASHBOARD_SQLITE_SUBTYPES` list (messaging/). If a new subtype
 * is added here but not there, it would fall outside the derived
 * `TOKEN_REQUIRED_SUBTYPES` and silently skip the confirmToken gate — a
 * fail-open security hole. This makes that impossible: the `const` assignment
 * fails to type-check whenever `_UnionCovered` is not `true`.
 */
type _AssertUnionSubtypesCovered<T extends true> = T;
type _UnionCovered =
  _AssertUnionSubtypesCovered<
    DashboardSqliteRequest['subtype'] extends DashboardSqliteSubtype ? true : never
  >;
const _unionCoveredCheck: _UnionCovered = true;

// ============================================================================
// Responses (subtype -> response shape)
// ============================================================================

interface DashboardSqliteFailure {
  success: false;
  error: string;
  /**
   * Whether retrying the same request could plausibly succeed.
   *
   * Set from the SQLite error classification on the read path, where the cause
   * is known. The dashboard previously inferred this by string-matching the
   * message for 'Query failed' — a fallback phrase that only appeared when no
   * specific error was available, so the retry had all but stopped firing once
   * error messages became more specific.
   *
   * Absent on write-path failures, which are not retried.
   */
  retriable?: boolean;
}

export type DashboardSqliteResponseFor<S extends DashboardSqliteSubtype> =
  | DashboardSqliteFailure
  | (
       S extends 'create_confirm_token' ? { success: true; confirmToken: string } :
      S extends 'query' ? { success: true; rows: BrowsingLogEntry[]; total: number } :
      S extends 'search' ? { success: true; rows: BrowsingLogEntry[]; total: number } :
      S extends 'toggle_star' ? { success: true; is_starred: number } :
      S extends 'delete' ? { success: true } :
      S extends 'update' ? { success: true } :
       S extends 'migrate' ? { success: true; count: number; read: number; inserted: number } :
       S extends 'clear_all' ? { success: true } :
      S extends 'get_count' ? { success: true; count: number } :
      S extends 'status' ? {
        success: true;
        initialized: boolean;
        path: string;
        fallback: boolean;
        fts5: boolean;
        compileOptions?: string[];
        compileOptionsSource?: 'opfs-worker' | 'idb' | 'fallback';
        initError?: string;
        // OPFS migration status (PBI: 2026-07-17-08)
        opfsMigrationV2Done?: boolean;
        opfsMigrationV2LastAttemptedAt?: string | null;
        opfsMigrationV2CompletedAt?: string | null;
        opfsMigrationV2RecordCount?: number | null;
        // IDB migration status (PBI: 2026-08-27-02)
        idbMigrationV2Done?: boolean;
        opfsLegacyDbPath?: string | null;
        idbLegacyDbName?: string | null;
      } :
      S extends 'cleanup_legacy' ? { success: true; removed: string[]; totalBytes: number } :
      S extends 'backfill_metadata' ? { success: true; updated: number; total: number } :
      S extends 'resync_legacy' ? { success: true; examined: number; written: number; skipped: number; total: number } :
      S extends 'backup_begin' ? { success: true; stagingName: string; totalBytes: number } :
      S extends 'backup_chunk' ? { success: true; data: string } :
      S extends 'backup_finish' ? { success: true } :
      S extends 'backup_abort' ? { success: true } :
      S extends 'restore_begin' ? { success: true; stagingName: string } :
      S extends 'restore_chunk' ? { success: true; written: number } :
      S extends 'restore_commit' ? { success: true } :
      S extends 'restore_abort' ? { success: true } :
      S extends 'import' ? { success: true; inserted: number; skipped: number; total: number } :
      S extends 'append_to_obsidian' ? { success: true; appended: number } :
      S extends 'purge_now' ? { success: true; purged: number; skipped: boolean } :
      S extends 'content_purge_now' ? { success: true; purged: number; skipped: boolean } :
      S extends 'audit_log_query' ? { success: true; rows: Array<AuditLogEntry>; total: number } :
      S extends 'archive_preview' ? { success: true; preview: ArchivePreviewData } :
      S extends 'archive_create' ? { success: true; stagingName: string; recordCount: number } :
      S extends 'archive_cleanup' ? { success: true; removed: string[] } :
      S extends 'archive_export' ? { success: true; chunk: number[]; nextOffset: number; total: number; done: boolean } :
      S extends 'archive_prepare_incoming' ? { success: true; stagingName: string } :
      S extends 'archive_restore_preview' ? { success: true; preview: ArchiveRestorePreviewData } :
      S extends 'archive_restore' ? { success: true; restored: number; restoredDeleted: number; skipped: number; skippedInvalid: number } :
      S extends 'archive_delete_by_staging' ? { success: true; deleted: number; remaining: number; freelistBefore: number; freelistAfter: number; vacuumOk: boolean } :
      S extends 'archive_open' ? { success: true } :
      S extends 'archive_query' ? { success: true; rows: ArchiveSessionRow[]; total: number } :
      S extends 'archive_update' ? { success: true; dirty: boolean } :
      S extends 'archive_save' ? { success: true; dirty: boolean } :
      S extends 'archive_close' ? { success: true; dirty: boolean } :
      S extends 'archive_status' ? { success: true; status: ArchiveSessionStatusData } :
      never
    );

/**
 * Compile-time guard that every canonical subtype also has a success-side
 * mapping in `DashboardSqliteResponseFor` (the `:88-93` request-union guard's
 * response twin). The conditional chain above ends in `never`, but nothing
 * previously tied it to `ALL_DASHBOARD_SQLITE_SUBTYPES`: a subtype added to
 * the canonical list without a success mapping made `DashboardSqliteResponseFor<S>`
 * collapse to just `DashboardSqliteFailure`, and every downstream success-side
 * `Extract<...>` on it silently became `never` — the gateway's handler switch
 * would type-check while never matching. This folds the "missing" set over the
 * whole subtype union (a missing subtype's response union is exactly
 * `DashboardSqliteFailure`, so it survives the fold) and fails the const
 * assignment whenever the set is not empty.
 */
type _SubtypeWithoutSuccessResponse<S extends DashboardSqliteSubtype> =
  S extends DashboardSqliteSubtype
    ? DashboardSqliteResponseFor<S> extends DashboardSqliteFailure ? S : never
    : never;
type _AssertSuccessResponsesCovered<T extends true> = T;
type _SuccessResponsesCovered =
  _AssertSuccessResponsesCovered<
    _SubtypeWithoutSuccessResponse<DashboardSqliteSubtype> extends never ? true : never
  >;
const _successResponsesCoveredCheck: _SuccessResponsesCovered = true;
