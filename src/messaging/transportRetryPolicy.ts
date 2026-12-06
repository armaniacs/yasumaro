import type { SqliteMessageType } from './sqliteMessages.js';

export const RETRY_SAFE = 'retry-safe' as const;
export const RETRY_UNSAFE = 'retry-unsafe' as const;
export const RETRY_UNCONFIGURED = 'unconfigured' as const;

export type TransportRetryPolicy =
  | typeof RETRY_SAFE
  | typeof RETRY_UNSAFE
  | typeof RETRY_UNCONFIGURED;

export interface TransportRetryOptions {
  noRetry?: boolean;
}

type TransportMessageType = SqliteMessageType;

/**
 * Exhaustive per-type table: `Record<SqliteMessageType, ...>` makes the
 * compiler reject any new message type until it gets an explicit policy
 * decision. A string-keyed partial table silently degraded new types to
 * "never retry" via the `?? RETRY_UNCONFIGURED` fallback, quietly losing the
 * retry-once recovery the M12 fix depends on.
 */
const RETRY_POLICY_TABLE: Record<TransportMessageType, TransportRetryPolicy> = {
  // A lost response does not prove that a write failed, and the backends do
  // not share a duplicate-insert or batch-progress recovery contract.
  SQLITE_INSERT: RETRY_UNSAFE,
  SQLITE_INSERT_BATCH: RETRY_UNSAFE,
  SQLITE_UPDATE: RETRY_SAFE,
  SQLITE_DELETE: RETRY_SAFE,
  SQLITE_TOGGLE_STAR: RETRY_UNSAFE,
  SQLITE_AUDIT_LOG_INSERT: RETRY_UNSAFE,
  SQLITE_QUERY: RETRY_SAFE,
  SQLITE_AUDIT_LOG_QUERY: RETRY_SAFE,
  SQLITE_COUNT: RETRY_SAFE,
  SQLITE_STATUS: RETRY_SAFE,
  SQLITE_INIT: RETRY_SAFE,
  // Chunked backup-download session (PBI 2026-12-02-03). BEGIN copies the
  // live DB to staging and issues a fresh staging name, so a retried begin
  // would orphan the first staging file — same rule as the restore direction.
  // FINISH deletes staging after a size cross-check; a lost response must not
  // trigger a second deletion of an already-freed name. CHUNK reads are
  // idempotent slices and ABORT is an idempotent removal, so both tolerate
  // a transport retry.
  SQLITE_BACKUP_BEGIN: RETRY_UNSAFE,
  SQLITE_BACKUP_CHUNK: RETRY_SAFE,
  SQLITE_BACKUP_FINISH: RETRY_UNSAFE,
  SQLITE_BACKUP_ABORT: RETRY_SAFE,
  // Staging session transport. BEGIN issues a fresh staging name, so a
  // retried begin would orphan the first staging file — same rule as the
  // archive prepare-incoming row. COMMIT swaps the live DB: a lost response
  // must not trigger a second replacement. APPEND re-writes the same bytes
  // at the same declared offset (idempotent), and ABORT is an idempotent
  // removal, so both tolerate a transport retry.
  SQLITE_RESTORE_BEGIN: RETRY_UNSAFE,
  SQLITE_RESTORE_APPEND: RETRY_SAFE,
  SQLITE_RESTORE_COMMIT: RETRY_UNSAFE,
  SQLITE_RESTORE_ABORT: RETRY_SAFE,
  SQLITE_CLEAR_ALL: RETRY_SAFE,
  SQLITE_PURGE: RETRY_UNSAFE,
  CONTENT_PURGE: RETRY_UNSAFE,
  SQLITE_AUDIT_LOG_PURGE: RETRY_UNSAFE,
  SQLITE_HEALTH_CHECK: RETRY_SAFE,
  SQLITE_ARCHIVE_PREVIEW: RETRY_SAFE,
  SQLITE_ARCHIVE_CREATE: RETRY_UNSAFE,
  SQLITE_ARCHIVE_CLEANUP: RETRY_SAFE,
  SQLITE_ARCHIVE_EXPORT: RETRY_SAFE,
  SQLITE_ARCHIVE_PREPARE_INCOMING: RETRY_UNSAFE,
  SQLITE_ARCHIVE_RESTORE_PREVIEW: RETRY_SAFE,
  SQLITE_ARCHIVE_RESTORE: RETRY_UNSAFE,
  SQLITE_ARCHIVE_DELETE_BY_STAGING: RETRY_UNSAFE,
  SQLITE_ARCHIVE_OPEN: RETRY_UNSAFE,
  SQLITE_ARCHIVE_QUERY: RETRY_SAFE,
  SQLITE_ARCHIVE_UPDATE: RETRY_SAFE,
  SQLITE_ARCHIVE_SAVE: RETRY_UNSAFE,
  SQLITE_ARCHIVE_CLOSE: RETRY_UNSAFE,
  SQLITE_ARCHIVE_STATUS: RETRY_SAFE,
  // Handler-backed but not routed through any wire table (no gateway
  // sender); an explicit decision keeps the table exhaustive.
  SQLITE_SEARCH: RETRY_UNCONFIGURED,
};

export const TRANSPORT_RETRY_POLICIES: ReadonlyMap<string, TransportRetryPolicy> = new Map(
  Object.entries(RETRY_POLICY_TABLE),
);

export function getTransportRetryPolicy(messageType: string): TransportRetryPolicy {
  return TRANSPORT_RETRY_POLICIES.get(messageType) ?? RETRY_UNCONFIGURED;
}

export function shouldRetryTransport(
  messageType: string,
  options: TransportRetryOptions = {},
): boolean {
  return options.noRetry !== true && getTransportRetryPolicy(messageType) === RETRY_SAFE;
}
