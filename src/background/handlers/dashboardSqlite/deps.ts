import { settingsRepository } from '../../../utils/storage/SettingsRepository.js';
import { formatEntriesToMarkdown } from '../../../utils/markdownFormatter.js';
import { ObsidianClient } from '../../obsidianClient.js';
import type { AuditLogEntry, BrowsingLogEntry, BrowsingLogRecord } from '../../../utils/sqlite-types.js';
import type { CallResult, SqliteError } from '../../sqlite/offscreenGateway.js';
import type { ArchivePreviewData, ArchiveCreateData, ArchiveExportData, ArchiveRestorePreviewData, ArchiveRestoreData, ArchivePurgeData, ArchiveSessionRow, ArchiveSessionStatusData } from '../../../messaging/sqliteMessages.js';
import { ARCHIVE_DESCRIPTORS, type ArchiveDescriptor } from '../../../messaging/archiveWireTable.js';
import { SQLITE_WIRE_DESCRIPTORS, type SqliteWireDescriptor } from '../../../messaging/sqliteWireTable.js';

/**
 * Intentionally narrower than the offscreen UPDATABLE_FIELDS (31 fields):
 * the dashboard route permits only these 10, so dashboard edits can never
 * touch telemetry/AI-metering columns. Subset integrity is pinned by
 * dashboardMutableSubset.test.ts.
 */
export const DASHBOARD_MUTABLE_SUBSET = ['url', 'title', 'summary', 'tags', 'domain', 'visit_duration', 'scroll_ratio', 'is_starred', 'is_deleted', 'obsidian_synced'];
// VULN-006: cap bulk import rows to prevent SW/offscreen queue saturation
// (the append path already caps at MAX_APPEND_IDS). Values live in the
// messaging limits registry so validators and handlers cannot drift apart.
export { MAX_APPEND_IDS, MAX_IMPORT_ROWS } from '../../../utils/limits.js';

/**
 * Every result the SqliteClient-backed deps return carries its own failure
 * reason. The call that produced the failure is the only place that knows
 * why it failed, so the reason travels with the return value instead of
 * being read back out of shared state afterward.
 */
export type DepsResult<T> = CallResult<T>;

/**
 * Common failure mapping: every *Result deps call classifies its failure
 * (kind, message, retriable), so the handler only forwards the message and
 * retriable flag instead of reinterpreting them per case.
 */
export function toFailure(result: { success: false; error: SqliteError }): { success: false; error: string; retriable: boolean } {
  return { success: false, error: result.error.message, retriable: result.error.retriable };
}

/**
 * Shared table-driven skeleton (PBI 2026-10-06-19): validate -> invoke ->
 * toFailure -> project. Adapters normalize their descriptor row into the
 * narrow shape and resolve the deps method (with their own error prefix);
 * layer policies stay in the adapters.
 *
 * `invoke` is declared with `never` rest params (PBI 2026-12-03-15): a
 * depsMethod-keyed deps union is assignable to a never-rest signature, so the
 * handlers hand the descriptor's own method over cast-free. The single
 * `as never[]` below is the one arity-erasure point: depsArgs is typed
 * `unknown[]` at the descriptor level, and the row that owns depsMethod also
 * owns the args it builds for that method.
 */
export interface TableDrivenDescriptor {
  validate: (raw: Record<string, unknown>) => string | null;
  depsArgs: (raw: Record<string, unknown>) => unknown[];
}

export async function runTableDriven(
  descriptor: TableDrivenDescriptor,
  raw: Record<string, unknown>,
  invoke: (...args: never[]) => Promise<DepsResult<unknown>>,
  project: (data: unknown) => Record<string, unknown>,
): Promise<unknown> {
  const invalid = descriptor.validate(raw);
  if (invalid !== null) return { success: false, error: invalid };
  const result = await invoke(...(descriptor.depsArgs(raw) as never[]));
  if (!result.success) return toFailure(result);
  return { success: true, ...project(result.data) };
}

/** Deps consumed by the read-only subtype group (never mutates, never needs a confirmToken). */
export interface ReadOnlyDeps {
  query: (params: Record<string, unknown>) => Promise<DepsResult<{ rows: unknown[]; total: number }>>;
  search: (query: string, limit: number | undefined, offset: number, options?: { orderBy?: 'rank' | 'created_at'; orderDir?: 'ASC' | 'DESC'; tagFilter?: string; since?: number; until?: number }) => Promise<DepsResult<{ rows: unknown[]; total: number }>>;
  getCount: () => Promise<DepsResult<number>>;
  /**
   * Deliberately not a DepsResult: getStatus() reports initialization
   * failure inside its success value (as `initError`) so the diagnostics
   * panel can display it, rather than as a DepsResult failure — see
   * SqliteClient.getStatus().
   */
  getStatus: () => Promise<Record<string, unknown> | null>;
  queryAuditLog: (options: { limit?: number; offset?: number }) => Promise<DepsResult<{ rows: Array<AuditLogEntry>; total: number }>>;
  createConfirmToken: (action: string, id?: number, scopeHash?: string) => Promise<string>;
  verifyConfirmToken: (token: string, action: string, id?: number, scopeHash?: string) => Promise<boolean>;
}

/** Deps consumed by the everyday dashboard mutation group (toggle_star/delete/update/clear_all/append_to_obsidian). */
export interface CoreCrudDeps {
  toggleStar: (id: number) => Promise<DepsResult<{ is_starred: number }>>;
  delete: (id: number) => Promise<DepsResult<void>>;
  update: (id: number, changes: Record<string, unknown>) => Promise<DepsResult<void>>;
  clearAll: () => Promise<DepsResult<void>>;
  query: (params: Record<string, unknown>) => Promise<DepsResult<{ rows: unknown[]; total: number }>>;
  getSettings: () => Promise<Record<string, unknown>>;
  /**
   * Re-read consent before an outbound export (PBI 2026-10-19-11). Supplied by
   * the composition root; the handler must not implement its own consent check.
   */
  isConsentGranted: () => Promise<boolean>;
  formatEntriesToMarkdown: (entries: BrowsingLogEntry[]) => string | null;
  appendToDailyNote: (markdown: string) => Promise<void>;
}

/** Deps consumed by the maintenance/migration/backup group. */
export interface MaintenanceBatchDeps {
  insert: (record: Record<string, unknown>) => Promise<DepsResult<{ id: number }>>;
  /** Batched import path (PBI 2026-09-11-07): one round trip per import instead
   * of one per row. `count` = inserted rows, `skipped` = UNIQUE duplicates. */
  insertBatch: (records: Record<string, unknown>[]) => Promise<DepsResult<{ count: number; skipped: number }>>;
  getSettings: () => Promise<Record<string, unknown>>;
  purgeOldRecords: (days?: number, max?: number) => Promise<DepsResult<{ purged: number }>>;
  purgeContent: (days?: number, max?: number, includeStarred?: boolean) => Promise<DepsResult<{ purged: number }>>;
  runMigration: () => Promise<
    | { success: true; count: number; read: number; inserted: number; error?: string }
    | { success: false; error?: string; count?: number; read?: number; inserted?: number }
  >;
  runBackfill: () => Promise<{ updated: number; total: number }>;
  runCleanup: () => Promise<{ removed: string[]; totalBytes: number }>;
  runLegacyResync: (options?: { maxRecords?: number }) => Promise<{ examined: number; written: number; skipped: number; total: number }>;
}

/**
 * Deps consumed by the chunked backup-download session group. The staging
 * name is issued by backup_begin and carried on every later call, so the SW
 * never holds session state (MV3 ephemeral rule, same as restore). (PBI 2026-12-02-03)
 */
export interface BackupSessionDeps {
  /** Stages a copy of the live DB; resolves to staging name + totals. */
  backupBegin: () => Promise<DepsResult<{ stagingName: string; totalBytes: number }>>;
  /** Reads one capped slice of the staged copy as base64. */
  backupChunk: (stagingName: string, offset: number, length: number) => Promise<DepsResult<string>>;
  /** Cross-checks the staged size and frees staging. */
  backupFinish: (stagingName: string, totalBytes: number) => Promise<DepsResult<void>>;
  /** Frees staging (failure cleanup; best-effort). */
  backupAbort: (stagingName: string) => Promise<DepsResult<void>>;
}

/**
 * Deps consumed by the chunked restore session group. The staging name is
 * issued by restore_begin and carried on every later call, so the SW never
 * holds session state (MV3 ephemeral rule).
 */
export interface RestoreSessionDeps {
  /** Issues the staging name; resolves to `restore_incoming_<uuid>.db`. */
  restoreBegin: (totalBytes: number, totalChunks: number) => Promise<DepsResult<string>>;
  /** Writes one base64 chunk at its byte offset; resolves to bytes written. */
  restoreAppendChunk: (stagingName: string, offset: number, dataBase64: string) => Promise<DepsResult<number>>;
  /** Validates the staged file and swaps it in for the live DB. */
  restoreCommit: (stagingName: string, totalBytes: number) => Promise<DepsResult<void>>;
  /** Removes the staging file (failure cleanup; best-effort). */
  restoreAbort: (stagingName: string) => Promise<DepsResult<void>>;
}

/**
 * Deps consumed by the archive group (PBI 2026-09-06-02). All client-backed:
 * the actual work happens in the offscreen document / OPFS worker, where the
 * staging registry and second engine live.
 */
export interface ArchiveDeps {
  archivePreview: (cutoffDate: string, cutoffMs: number, includeDeleted: boolean) => Promise<DepsResult<ArchivePreviewData>>;
  archiveCreate: (params: { cutoffDate: string; cutoffMs: number; includeDeleted: boolean; yasumaroVersion: string }) => Promise<DepsResult<ArchiveCreateData>>;
  archiveCleanup: () => Promise<DepsResult<{ removed: string[] }>>;
  archiveExportChunk: (stagingName: string, offset: number, length: number) => Promise<DepsResult<ArchiveExportData>>;
  archivePrepareIncoming: () => Promise<DepsResult<string>>;
  archiveRestorePreview: (stagingName: string) => Promise<DepsResult<ArchiveRestorePreviewData>>;
  archiveRestore: (stagingName: string) => Promise<DepsResult<ArchiveRestoreData>>;
  archiveDeleteByStaging: (stagingName: string) => Promise<DepsResult<ArchivePurgeData>>;
  archiveOpen: (stagingName: string) => Promise<DepsResult<void>>;
  archiveQuery: (stagingName: string, query: string, limit: number, offset: number) => Promise<DepsResult<{ rows: ArchiveSessionRow[]; total: number }>>;
  archiveUpdate: (stagingName: string, id: number, changes: Record<string, unknown>) => Promise<DepsResult<{ dirty: boolean }>>;
  archiveSave: (stagingName: string) => Promise<DepsResult<{ dirty: boolean }>>;
  archiveClose: (stagingName: string) => Promise<DepsResult<{ dirty: boolean }>>;
  archiveStatus: () => Promise<DepsResult<ArchiveSessionStatusData>>;
}

export type { ArchivePurgeData };

/**
 * Manifest-wired ObsidianClient singleton for the append path. The
 * composition root injects its `obsidian` singleton once via onReady
 * (compositionManifest.dashboardSqliteHandler); tests inject a fake via
 * setObsidianClient. The lazy default below is the standalone/test fallback
 * only — it lets single-module use work without booting the container, but
 * production must reach the client through the composition root so both
 * paths observe one instance (no double generation). Module state is an
 * SW-lifetime cache only.
 */
let obsidianSingleton: ObsidianClient | undefined;

function getObsidianClient(): ObsidianClient {
  if (!obsidianSingleton) {
    obsidianSingleton = new ObsidianClient();
  }
  return obsidianSingleton;
}

/**
 * Inject the ObsidianClient used by appendToDailyNote. Production wiring
 * comes from the manifest's onReady; tests pass a fake.
 */
export function setObsidianClient(client: ObsidianClient): void {
  obsidianSingleton = client;
}

/**
 * Every descriptor's deps method must name a real ArchiveDeps member: a
 * typo'd row fails here instead of throwing at request time.
 */
type _TableDepsMethodsLive = ArchiveDescriptor['depsMethod'] extends keyof ArchiveDeps ? true : never;
const _checkTableDepsMethods: _TableDepsMethodsLive = true;

/** Union of the archive group — what createArchiveHandler needs. */
export type DashboardArchiveHandlerDeps = ArchiveDeps;

/** Union of the four groups — what createDashboardSqliteHandler needs as a whole. Unchanged external shape. */
export type DashboardSqliteHandlerDeps = ReadOnlyDeps & CoreCrudDeps & MaintenanceBatchDeps & BackupSessionDeps & RestoreSessionDeps & ArchiveDeps;

/**
 * Every query/mutate descriptor's deps method must name a real handler deps
 * member: a typo'd row fails here instead of throwing at request time.
 * (insertAuditLog carries depsMethod null — its only caller drives
 * SqliteClient directly — so only non-null rows are checked.)
 */
type _SqliteWireDepsMethodsLive = NonNullable<SqliteWireDescriptor['depsMethod']> extends keyof DashboardSqliteHandlerDeps ? true : never;
const _checkSqliteWireDepsMethods: _SqliteWireDepsMethodsLive = true;

/**
 * The operations this handler needs that a SqliteClient can supply.
 *
 * Everything outside this set (migration, confirm tokens, backfill, cleanup)
 * is owned by the Service Worker and has to be passed in separately.
 */
export interface SqliteClientBackedDeps {
  runMigration: DashboardSqliteHandlerDeps['runMigration'];
  createConfirmToken: DashboardSqliteHandlerDeps['createConfirmToken'];
  verifyConfirmToken: DashboardSqliteHandlerDeps['verifyConfirmToken'];
  runBackfill: DashboardSqliteHandlerDeps['runBackfill'];
  runCleanup: DashboardSqliteHandlerDeps['runCleanup'];
  runLegacyResync: DashboardSqliteHandlerDeps['runLegacyResync'];
  /**
   * The consent source the Service Worker owns (PBI 2026-10-19-11). It lives in
   * this bag rather than a new positional parameter so every existing caller of
   * `createSqliteClientDeps` keeps its shape; the handler still receives it as an
   * explicit `CoreCrudDeps` member and never reads the consent module itself.
   */
  isConsentGranted: () => Promise<boolean>;
}

/**
 * Builds the handler's dependencies from a SqliteClient.
 *
 * Both the Service Worker and the tests go through this, so there is one
 * answer to "how is this handler wired". Previously the two were assembled
 * independently and had drifted: the test-only wrapper stubbed migration,
 * confirm-token, backfill and cleanup, so the Service Worker's real
 * implementations of those four were never exercised by any test.
 */
export function createSqliteClientDeps(
  sqliteClient: import('../../sqlite/offscreenGateway.js').SqliteClient,
  serviceWorkerDeps: SqliteClientBackedDeps,
): DashboardSqliteHandlerDeps {
  return {
    // Every delegate keeps the failure reason attached to the call that
    // produced it, rather than routing it through shared client state.
    query: (params) => sqliteClient.query(params),
    // Query/mutate delegates (PBI 2026-09-20-16): each op encodes through
    // its wire-table descriptor, so the SqliteClient overloads resolve
    // without casts and op construction lives in exactly one place. `query`
    // keeps its direct passthrough: no precise records-op overload exists
    // (the first overload takes the StorageQuery itself), and the gateway
    // uses the records row's encodeOp for the plain-query path instead.
    search: (text, limit, offset, options) =>
      sqliteClient.query(SQLITE_WIRE_DESCRIPTORS.search.encodeOp(text, limit, offset, options)),
    toggleStar: (id) => sqliteClient.mutate(SQLITE_WIRE_DESCRIPTORS.toggleStar.encodeOp(id)),
    delete: (id) => sqliteClient.mutate(SQLITE_WIRE_DESCRIPTORS.delete.encodeOp(id)),
    update: (id, changes) => sqliteClient.mutate(SQLITE_WIRE_DESCRIPTORS.update.encodeOp(id, changes)),
    getCount: () => sqliteClient.query(SQLITE_WIRE_DESCRIPTORS.count.encodeOp()),
    clearAll: () => sqliteClient.maintain({ type: 'clearAll' }),
    // WHY: `Record<string, unknown>` is not structurally compatible with `BrowsingLogRecord` (missing required fields)
    insert: (record) => sqliteClient.mutate(SQLITE_WIRE_DESCRIPTORS.insert.encodeOp(record as unknown as BrowsingLogRecord)),
    // PBI 2026-09-11-07: batched import — one offscreen round trip per import.
    insertBatch: (records) => sqliteClient.mutate(SQLITE_WIRE_DESCRIPTORS.insertBatch.encodeOp(records as unknown as BrowsingLogRecord[])),
    // Chunked restore session (staging transport): the base64 chunk passes
    // through untouched — decoding happens once in the offscreen document.
    restoreBegin: (totalBytes, totalChunks) => sqliteClient.maintain({ type: 'restorePrepareIncoming', totalBytes, totalChunks }),
    restoreAppendChunk: (stagingName, offset, dataBase64) => sqliteClient.maintain({ type: 'restoreAppend', stagingName, offset, dataBase64 }),
    restoreCommit: (stagingName, totalBytes) => sqliteClient.maintain({ type: 'restoreCommit', stagingName, totalBytes }),
    restoreAbort: (stagingName) => sqliteClient.maintain({ type: 'restoreAbort', stagingName }),
    // Deliberately not a result union: getStatus() reports initialization failure
    // inside its success value so the diagnostics panel can display it.
    getStatus: () => sqliteClient.getStatus(),
    purgeOldRecords: (days?: number, max?: number) =>
      sqliteClient.maintain({ type: 'purgeOldRecords', retentionDays: days, maxRecords: max }),
    purgeContent: (days?: number, max?: number, includeStarred?: boolean) =>
      sqliteClient.maintain({ type: 'purgeContent', retentionDays: days, maxRecords: max, includeStarred }),
    // Chunked backup-download session (staging transport, PBI 2026-12-02-03):
    // the base64 chunk passes through untouched — decoding happens once in
    // the dashboard alias.
    backupBegin: () => sqliteClient.maintain({ type: 'backupBegin' }),
    backupChunk: (stagingName, offset, length) => sqliteClient.maintain({ type: 'backupChunk', stagingName, offset, length }),
    backupFinish: (stagingName, totalBytes) => sqliteClient.maintain({ type: 'backupFinish', stagingName, totalBytes }),
    backupAbort: (stagingName) => sqliteClient.maintain({ type: 'backupAbort', stagingName }),
    // Archive group (PBI 2026-09-06-02): client-backed — the work happens in
    // the offscreen document / OPFS worker where the staging registry lives.
    // Each delegate encodes its MaintainOp through the wire-table descriptor
    // (PBI 2026-09-09-05), so the SqliteClient overloads resolve without casts.
    // These typed wrappers are deliberately hand-written (PBI 2026-09-15-04):
    // each positional signature is type-checked against BOTH encodeRequest and
    // the ArchiveDeps member — deriving them from the table would erase the
    // per-op param types at handler call sites. The depsMethod compile-time
    // assert in archiveWireTable.ts pins the op ↔ member sync instead.
    archivePreview: (cutoffDate, cutoffMs, includeDeleted) =>
      sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archivePreview.encodeRequest(cutoffDate, cutoffMs, includeDeleted)),
    archiveCreate: (params) => sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archiveCreate.encodeRequest(params)),
    archiveCleanup: () => sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archiveCleanup.encodeRequest()),
    archiveExportChunk: (stagingName, offset, length) =>
      sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archiveExport.encodeRequest(stagingName, offset, length)),
    archivePrepareIncoming: () => sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archivePrepareIncoming.encodeRequest()),
    archiveRestorePreview: (stagingName) =>
      sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archiveRestorePreview.encodeRequest(stagingName)),
    archiveRestore: (stagingName) => sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archiveRestore.encodeRequest(stagingName)),
    archiveDeleteByStaging: (stagingName) =>
      sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archiveDeleteByStaging.encodeRequest(stagingName)),
    archiveOpen: (stagingName) => sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archiveOpen.encodeRequest(stagingName)),
    archiveQuery: (stagingName, query, limit, offset) =>
      sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archiveQuery.encodeRequest(stagingName, query, limit, offset)),
    archiveUpdate: (stagingName, id, changes) =>
      sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archiveUpdate.encodeRequest(stagingName, id, changes)),
    archiveSave: (stagingName) => sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archiveSave.encodeRequest(stagingName)),
    archiveClose: (stagingName) => sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archiveClose.encodeRequest(stagingName)),
    archiveStatus: () => sqliteClient.maintain(ARCHIVE_DESCRIPTORS.archiveStatus.encodeRequest()),
      getSettings: () => settingsRepository.getAll() as Promise<Record<string, unknown>>,
     formatEntriesToMarkdown: (entries) => formatEntriesToMarkdown(entries),
     queryAuditLog: (options) => sqliteClient.query(SQLITE_WIRE_DESCRIPTORS.auditLog.encodeOp(options)),
    appendToDailyNote: async (markdown) => {
      await getObsidianClient().appendToDailyNote(markdown);
    },
    ...serviceWorkerDeps,
  };
}
