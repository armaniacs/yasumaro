// @layer 1 — OffscreenGateway (background → offscreen hop)
// Extracted from sqliteGateway.ts (390l) to give each hop its own locality (PBI 07).

import { ErrorCode } from '../../utils/logger/types.js';
import { logError, logInfo } from '../../utils/logger/api.js';
import { getOffscreenTransportName } from '../offscreenTransport.js';
import { errorMessage } from '../../utils/errorUtils.js';
import { pickStatusExtras } from '../../messaging/sqliteValidators.js';
import { recordSqliteFailure, recordSqliteSuccess } from '../sqliteAlert.js';
import type { SqliteError, QueryOp, MutateOp, MaintainOp, AuditLogRecord } from '../../messaging/sqliteRpcClient.js';
import { categorizeError } from '../../messaging/sqliteRpcClient.js';
import type { SqliteMessageType } from '../../messaging/sqliteMessages.js';
import type {
  OffscreenStatusResponse,
  OffscreenStatusData,
  ArchiveSessionRow,
  ArchiveSessionStatusData,
  ArchivePurgeData,
  ArchivePreviewData,
  ArchiveCreateData,
  ArchiveExportData,
  ArchiveRestorePreviewData,
  ArchiveRestoreData,
} from '../../messaging/sqliteMessages.js';
import type { OffscreenTransport } from '../offscreenTransport.js';
import { createOffscreenTransport } from '../offscreenTransport.js';
import type { BrowsingLogRecord, StorageQuery } from '../../utils/sqlite-types.js';
import { archiveWireFor, isArchiveOpType, type ArchiveOpType } from '../../messaging/archiveWireTable.js';
import { sqliteWireFor, sqliteMaintainWireFor, isSqliteWireOp } from '../../messaging/sqliteWireTable.js';
import type { SqliteResult } from '../../messaging/sqliteResults.js';

// The wire-result vocabulary itself is owned by the neutral messaging layer
// (SqliteResult, PBI 2026-12-05-09); this module only re-exports it.
export type { SqliteResult };
export type { SqliteError };
export { categorizeError };

type GatewaySuccessResponse = { success: true } & Record<string, unknown>;

/** The single execution seam accepts any op the three wire tables route. */
export type SqliteGatewayOp = QueryOp | MutateOp | MaintainOp;

export class OffscreenGateway {
  private readonly injectedTransport: OffscreenTransport | null;
  private transportPromise: Promise<OffscreenTransport> | null = null;
  constructor(transport?: OffscreenTransport) { this.injectedTransport = transport ?? null; }

  /** Resolve the container transport once (build-time browser split inside). */
  private getTransport(): Promise<OffscreenTransport> {
    if (this.injectedTransport) return Promise.resolve(this.injectedTransport);
    this.transportPromise ??= (async () => {
      const transport = await createOffscreenTransport();
      await logInfo(`Offscreen transport selected: ${getOffscreenTransportName()}`, { source: 'sqlite' });
      return transport;
    })();
    return this.transportPromise;
  }

  /**
   * The single transport seam (PBI 04). Every branch routes through here, so
   * the neutral policy table's retry decision is applied at exactly one
   * transport boundary — no gateway method adds a caller-side override.
   */
  private async callInternal<T, R = unknown>(type: SqliteMessageType, payload: Record<string, unknown> = {}, transform?: (res: Extract<R, { success: true }>) => T, traceId?: string): Promise<SqliteResult<T>> {
    try {
      const transport = await this.getTransport();
      const res = await transport.msgOffscreen(type, payload, traceId);
      if (!res?.success) {
        const msg = res && 'error' in res ? String(res.error) : `${type} failed`;
        recordSqliteFailure(type, msg);
        logError('SQLite Gateway: call failed', { error: msg, traceId }, ErrorCode.STORAGE_READ_FAILURE, 'sqlite');
        return { success: false, error: categorizeError(msg) };
      }
      recordSqliteSuccess();
      return { success: true, data: transform ? transform(res as Extract<R, { success: true }>) : (res as unknown as T) };
    } catch (error) {
      const msg = errorMessage(error);
      recordSqliteFailure(type, msg);
      logError('SQLite Gateway: call failed', { error: msg, traceId }, ErrorCode.STORAGE_READ_FAILURE, 'sqlite');
      return { success: false, error: categorizeError(msg) };
    }
  }

  /**
   * The single execution seam (PBI 04): every op routes through its wire-table
   * row + callInternal. Adding a QueryOp/MutateOp kind without a row fails the
   * table's compile-time sync assert; a drifted lookup fails closed here.
   * Adding a maintain op needs only the row (or archive entry) — the overload
   * lists on query/mutate/maintain stay type-level adapters for call-site
   * precision, so no dispatch logic is ever hand-updated per op.
   */
  async execute(op: SqliteGatewayOp): Promise<SqliteResult<unknown>> {
    if (isQueryOp(op)) {
      const row = sqliteWireFor(op.kind);
      if (!row || row.family !== 'query') throw new Error('Unhandled query op');
      return this.callInternal<unknown>(
        row.messageType,
        row.encodePayload(op),
        (res) => row.decodeGateway(res),
      );
    }
    // MutateOp and MaintainOp share the `type` discriminator but never share
    // an op name (each is compile-time synced with its own table), so the
    // wire-table membership decides the family.
    if (isSqliteWireOp(op.type)) {
      const row = sqliteWireFor(op.type);
      if (!row || row.family !== 'mutate') throw new Error('Unhandled mutate op');
      // Retry safety is owned by the neutral policy table. A lost response can
      // follow a committed write, so this hop must not infer replay safety from
      // the operation name or add a caller-side retry override.
      return this.callInternal<unknown>(
        row.messageType,
        row.encodePayload(op as MutateOp),
        (res) => row.decodeGateway(res),
        (op as { traceId?: string }).traceId,
      );
    }
    // Archive ops (PBI 2026-09-07-22): routed through ARCHIVE_WIRE_TABLE.
    // The op object minus its discriminator is the wire payload; the table
    // supplies the message type, response decoder, and retry policy. The
    // transport applies that policy at the messaging boundary.
    if (isArchiveOpType(op.type)) {
      const entry = archiveWireFor(op.type);
      if (!entry) throw new Error(`Unhandled maintain op: ${op.type}`);
      const { type: _discriminator, ...payload } = op as unknown as Record<string, unknown>;
      // Decode ownership lives in the wire-table row (PBI 2026-09-23-02):
      // the gateway references entry.decodeResponse instead of a local
      // decoder copy, so a shape change fails in the row's codec, not here.
      // (PBI 2026-09-15-04: decode throws still surface as SqliteResult
      // errors instead of silent undefined.)
      const decode = (res: GatewaySuccessResponse) => entry.decodeResponse(res);
      return this.callInternal<unknown>(
        entry.messageType,
        payload,
        decode,
      );
    }
    // Non-archive maintain ops (PBI 2026-09-23-13): routed through
    // SQLITE_MAINTAIN_WIRE_TABLE, same seam as query()/mutate() above. The
    // row supplies the message type, the wire payload, and the response
    // decoder (including the backup-bytes decode and the SQLITE_PURGE vs
    // CONTENT_PURGE split); callInternal stays the single transport and
    // error-mapping seam. Exhaustiveness moved to the table's compile-time
    // two-way sync assert; a drifted lookup fails closed here.
    const row = sqliteMaintainWireFor(op.type);
    if (!row) throw new Error('Unhandled maintain op');
    return this.callInternal<unknown>(
      row.messageType,
      row.encodePayload(op as Exclude<MaintainOp, { type: ArchiveOpType }>),
      (res) => row.decodeGateway(res),
    );
  }

  async query(q?: StorageQuery): Promise<SqliteResult<{ rows: BrowsingLogRecord[]; total: number }>>;
  async query(op: Extract<QueryOp, { kind: 'search' }>): Promise<SqliteResult<{ rows: BrowsingLogRecord[]; total: number }>>;
  async query(op: Extract<QueryOp, { kind: 'count' }>): Promise<SqliteResult<number>>;
  async query(op: Extract<QueryOp, { kind: 'auditLog' }>): Promise<SqliteResult<{ rows: AuditLogRecord[]; total: number }>>;
  /** Thin adapter over execute() — the dispatch lives in the single seam. */
  async query(op: QueryOp | StorageQuery = {}): Promise<SqliteResult<unknown>> {
    if (isQueryOp(op)) return this.execute(op);
    // A plain StorageQuery still enters as the records op (the records row's
    // encodeOp folds it).
    return this.execute({ kind: 'records', q: op });
  }

  async mutate(op: Extract<MutateOp, { type: 'insert' }>): Promise<SqliteResult<{ id: number }>>;
  async mutate(op: Extract<MutateOp, { type: 'insertBatch' }>): Promise<SqliteResult<{ count: number; skipped: number }>>;
  async mutate(op: Extract<MutateOp, { type: 'update' }> | Extract<MutateOp, { type: 'delete' }>): Promise<SqliteResult<void>>;
  async mutate(op: Extract<MutateOp, { type: 'toggleStar' }>): Promise<SqliteResult<{ is_starred: number }>>;
  async mutate(op: Extract<MutateOp, { type: 'insertAuditLog' }>): Promise<SqliteResult<{ id: number }>>;
  /** Thin adapter over execute() — the dispatch lives in the single seam. */
  async mutate(op: MutateOp): Promise<SqliteResult<unknown>> {
    return this.execute(op);
  }

  async maintain(op: { type: 'init' }): Promise<SqliteResult<boolean>>;
  async maintain(op: { type: 'backupBegin' }): Promise<SqliteResult<{ stagingName: string; totalBytes: number }>>;
  async maintain(op: { type: 'backupChunk'; stagingName: string; offset: number; length: number }): Promise<SqliteResult<string>>;
  async maintain(op: { type: 'backupFinish'; stagingName: string; totalBytes: number } | { type: 'backupAbort'; stagingName: string }): Promise<SqliteResult<void>>;
  async maintain(op: { type: 'clearAll' }): Promise<SqliteResult<void>>;
  async maintain(op: { type: 'restorePrepareIncoming'; totalBytes: number; totalChunks: number }): Promise<SqliteResult<string>>;
  async maintain(op: { type: 'restoreAppend'; stagingName: string; offset: number; dataBase64: string }): Promise<SqliteResult<number>>;
  async maintain(op: { type: 'restoreCommit'; stagingName: string; totalBytes: number } | { type: 'restoreAbort'; stagingName: string }): Promise<SqliteResult<void>>;
  async maintain(op: { type: 'purgeOldRecords'; retentionDays?: number | undefined; maxRecords?: number | undefined } | { type: 'purgeContent'; retentionDays?: number | undefined; maxRecords?: number | undefined; includeStarred?: boolean | undefined } | { type: 'purgeAuditLog'; retentionDays?: number | undefined }): Promise<SqliteResult<{ purged: number }>>;
  async maintain(op: { type: 'healthCheck' }): Promise<SqliteResult<boolean>>;
  async maintain(op: { type: 'archivePreview'; cutoffDate: string; cutoffMs: number; includeDeleted: boolean }): Promise<SqliteResult<ArchivePreviewData>>;
  async maintain(op: { type: 'archiveCreate'; cutoffDate: string; cutoffMs: number; includeDeleted: boolean; yasumaroVersion: string }): Promise<SqliteResult<ArchiveCreateData>>;
  async maintain(op: { type: 'archiveCleanup' }): Promise<SqliteResult<{ removed: string[] }>>;
  async maintain(op: { type: 'archiveExport'; stagingName: string; offset: number; length: number }): Promise<SqliteResult<ArchiveExportData>>;
  async maintain(op: { type: 'archivePrepareIncoming' }): Promise<SqliteResult<string>>;
  async maintain(op: { type: 'archiveRestorePreview'; stagingName: string }): Promise<SqliteResult<ArchiveRestorePreviewData>>;
  async maintain(op: { type: 'archiveRestore'; stagingName: string }): Promise<SqliteResult<ArchiveRestoreData>>;
  async maintain(op: { type: 'archiveDeleteByStaging'; stagingName: string }): Promise<SqliteResult<ArchivePurgeData>>;
  async maintain(op: { type: 'archiveOpen'; stagingName: string }): Promise<SqliteResult<void>>;
  async maintain(op: { type: 'archiveQuery'; stagingName: string; query: string; limit: number; offset: number }): Promise<SqliteResult<{ rows: ArchiveSessionRow[]; total: number }>>;
  async maintain(op: { type: 'archiveUpdate'; stagingName: string; id: number; changes: Record<string, unknown> }): Promise<SqliteResult<{ dirty: boolean }>>;
  async maintain(op: { type: 'archiveSave'; stagingName: string }): Promise<SqliteResult<{ dirty: boolean }>>;
  async maintain(op: { type: 'archiveClose'; stagingName: string }): Promise<SqliteResult<{ dirty: boolean }>>;
  async maintain(op: { type: 'archiveStatus' }): Promise<SqliteResult<ArchiveSessionStatusData>>;
  /** Thin adapter over execute() — the dispatch lives in the single seam. */
  async maintain(op: MaintainOp): Promise<SqliteResult<unknown>> {
    return this.execute(op);
  }

  async status(): Promise<SqliteResult<Omit<OffscreenStatusData, 'success'>>> {
    // PBI 2026-09-11-03 (round 5): the extras projection is DERIVED from
    // SqliteStatusExtras via pickStatusExtras — adding a field to the STATUS
    // contract compiles here automatically (round 4's silent-drop bug class
    // is closed by construction instead of by list maintenance).
    const result = await this.callInternal<Omit<OffscreenStatusData, 'success'>, OffscreenStatusResponse>('SQLITE_STATUS', {}, (r) => ({ initialized: r.initialized, path: r.path, fallback: r.fallback, ...pickStatusExtras(r) }));
    return result;
  }

  async getStatus(): Promise<Omit<OffscreenStatusData, 'success'> | null> {
    const result = await this.status();
    if (result.success) return result.data;
    return { initialized: false, path: '', fallback: false, fts5: false, initError: result.error.message || 'Unknown error' };
  }
}

function isQueryOp(op: SqliteGatewayOp | StorageQuery): op is QueryOp { return typeof op === 'object' && op !== null && 'kind' in op; }

// Backward compat — keep both value and type for callers that use
// SqliteGateway / SqliteClient as types. SqliteClient used to be a
// pass-through class repeating the gateway's full overload surface; the
// gateway is the single implementation (SqliteResult<T> and SqliteRpcResult<T>
// are structurally identical, so existing type annotations keep working).
export const SqliteGateway = OffscreenGateway;
export type SqliteGateway = OffscreenGateway;
export const SqliteClient = OffscreenGateway;
export type SqliteClient = OffscreenGateway;

export type { CallResult } from '../../messaging/sqliteResults.js';

/**
 * Shared SqliteClient for the SW lifetime. The production instance is owned
 * by the composition root: the manifest `sqliteClient` entry's factory
 * delegates to getSharedSqliteClient, so both paths observe one instance
 * (no double generation). Tests inject a fake via setSharedSqliteClient.
 * The lazy default below is the standalone/test fallback only — it lets
 * single-module use work without booting the container, but production must
 * reach the client through the composition root. Module state is an
 * SW-lifetime cache only; durable state lives offscreen (OPFS).
 * See dev-docs/ADR/2026-09-17-module-singleton-policy.md.
 */
let sharedInstance: SqliteClient | null = null;
export function getSharedSqliteClient(): SqliteClient { if (!sharedInstance) sharedInstance = new SqliteClient(); return sharedInstance; }

/**
 * Inject the shared SqliteClient. The composition root owns the production
 * instance (manifest `sqliteClient` entry delegates to the accessor above);
 * tests pass a fake gateway so no offscreen transport is touched.
 */
export function setSharedSqliteClient(client: SqliteClient): void {
  sharedInstance = client;
}

/** Test seam — clears the shared instance (simulates the SW restart drop). */
export function __resetSharedSqliteClientForTesting(): void {
  sharedInstance = null;
}
