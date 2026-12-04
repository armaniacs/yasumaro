// @layer 1 — SQLite wire-result vocabulary (neutral messaging home)
// PBI 2026-12-05-09: the vocabulary's single home is this neutral module so
// neither hop's gateway owns the wire result type. offscreenGateway
// (background) and dashboardGateway (messaging) both re-export from here,
// which removed the last messaging → background implementation-module import.

import type { SqliteRpcResult } from './sqliteRpcClient.js';

/**
 * Result of every dashboard → SW sqlite hop. Type alias over the canonical
 * SqliteRpcResult (PBI 2026-12-05-09); do NOT redeclare the structure — the
 * union's single definition lives in sqliteRpcClient.ts, and a second
 * structural declaration would silently recreate a second home.
 */
export type SqliteResult<T> = SqliteRpcResult<T>;

/**
 * Alias for the same wire result, used by background call sites
 * (dailyPurgeHandler, dashboardSqlite/deps) that previously imported it as a
 * renamed re-export through offscreenGateway.
 */
export type CallResult<T> = SqliteRpcResult<T>;
