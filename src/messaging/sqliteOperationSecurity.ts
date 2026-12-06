/**
 * Single source of truth for which DASHBOARD_SQLITE operations require a
 * confirmToken.
 *
 * Design (fail-safe by construction — see
 * dev-docs/plans/2026-08-09-pbi23-phase3-senior-consultation.md §10.5–10.7):
 *
 * We encode the *exempt* (read-only) set, not a per-op `requiresToken: boolean`.
 * A new or forgotten operation is token-required by default, so a missing entry
 * fails safe (over-reject) rather than silently disabling the guard. The only
 * way to make an operation token-exempt is to add it to the explicit,
 * test-guarded `TOKEN_EXEMPT_OPS` allowlist — a deliberate, reviewable act.
 *
 * Both the receiver gate (`handlers`) and the sender (`dashboardSqliteService`)
 * derive their decision from this one table, so the two can never drift.
 *
 * ---------------------------------------------------------------------------
 * What the confirmToken actually defends against (assessed 2026-09-16)
 * ---------------------------------------------------------------------------
 *
 * NOT external attackers. Three layers already stop those, all of them ahead
 * of this one:
 *
 *   1. No `externally_connectable` in the manifest, so web pages and other
 *      extensions cannot reach chrome.runtime.sendMessage here at all — the
 *      browser refuses to deliver.
 *   2. `checkSenderTrust` rejects any sender whose `sender.id` is not our
 *      runtime id. That id is assigned by the browser and cannot be forged.
 *   3. DASHBOARD_SQLITE is registered `extension-only`, so even our own
 *      content scripts are rejected.
 *
 * Whatever reaches the token check is therefore already one of our own
 * extension pages — and any such page can call `create_confirm_token` freely
 * (it is in TOKEN_EXEMPT_OPS). So the token adds no barrier an attacker has to
 * clear. Do not treat "this op requires a token" as the reason a destructive
 * operation is safe from outside callers; layers 1–3 are that reason.
 *
 * What the token DOES provide:
 *
 *   - Parameter binding (scopeHash). A token issued for "archive before
 *     Sept 1" cannot authorize "archive everything": the receiver re-derives
 *     the hash from the payload it actually got and compares strictly. This
 *     catches our own bugs — a payload mutated between issuance and send —
 *     rather than an adversary.
 *   - Single use + 60s TTL, which bound how long an issued authorization
 *     stays meaningful.
 *   - Defence in depth if layers 1–3 ever regress.
 *
 * XSS inside our own dashboard is explicitly OUT of scope: a script running
 * there can mint its own tokens, so the gate cannot help. Keeping it out of
 * scope is a deliberate decision, not an oversight.
 *
 * A note on cost: tokens live in chrome.storage.session, which dies with the
 * MV3 service worker, so an issued token can vanish before it is verified.
 * dashboardGateway re-issues once on mismatch to absorb that (PBI
 * 2026-09-16-01). Replacing the two-step handshake with a single signed
 * payload was analysed in PBI 2026-09-16-03 and deliberately NOT done — see
 * that PBI for why the current shape was kept.
 */

import { computeScopeHash } from '../utils/scopeHash.js';

/**
 * The receiver's reply when a confirmToken fails verification. Shared so the
 * sender can recognize it exactly rather than matching on a copied literal.
 *
 * Recognizing it matters because the token can go missing for a reason that is
 * nobody's fault: tokens live in chrome.storage.session, which dies with the
 * MV3 service worker, so a token issued before an idle shutdown is gone by the
 * time it is verified — valid, unused, still inside its TTL. The sender
 * re-issues once on this exact reply (see dashboardGateway).
 *
 * This reply is produced BEFORE the operation runs, which is what makes that
 * re-issue safe: a rejected request has not touched any data.
 */
export const CONFIRM_TOKEN_MISMATCH_ERROR = 'Confirmation token mismatch';

/** Canonical list of every DASHBOARD_SQLITE subtype. Single source of truth. */
export const ALL_DASHBOARD_SQLITE_SUBTYPES = [
  'create_confirm_token',
  'query',
  'search',
  'toggle_star',
  'delete',
  'update',
  'migrate',
  'clear_all',
  'get_count',
  'status',
  'cleanup_legacy',
  'backfill_metadata',
  'resync_legacy',
  'backup_begin',
  'backup_chunk',
  'backup_finish',
  'backup_abort',
  'restore_begin',
  'restore_chunk',
  'restore_commit',
  'restore_abort',
  'import',
  'append_to_obsidian',
  'purge_now',
  'content_purge_now',
  'audit_log_query',
  'archive_preview',
  'archive_create',
  'archive_cleanup',
  'archive_export',
  'archive_delete_by_staging',
  'archive_prepare_incoming',
  'archive_restore_preview',
  'archive_restore',
  'archive_open',
  'archive_query',
  'archive_update',
  'archive_save',
  'archive_close',
  'archive_status',
] as const;

export type DashboardSqliteSubtype =
  (typeof ALL_DASHBOARD_SQLITE_SUBTYPES)[number];

/**
 * Read-only operations that must never mutate or exfiltrate user data.
 * Canonical safe set used by the allowlist-integrity test.
 */
export const READ_ONLY_OPS: ReadonlySet<DashboardSqliteSubtype> = new Set([
  'create_confirm_token',
  'query',
  'search',
  'get_count',
  'status',
  'audit_log_query',
  'archive_preview',
  'archive_restore_preview',
  'archive_query',
  'archive_status',
]);

/**
 * Subtypes exempt from the confirmToken gate. Kept as its own literal list
 * (not aliased to READ_ONLY_OPS) so the integrity test can assert every exempt
 * op is also a read-only op — catching a destructive op mistakenly added here.
 */
export const TOKEN_EXEMPT_OPS = [
  'create_confirm_token',
  'query',
  'search',
  'get_count',
  'status',
  'audit_log_query',
  'archive_preview',
  'archive_restore_preview',
  'archive_query',
  'archive_status',
] as const;

export const tokenExempt: ReadonlySet<DashboardSqliteSubtype> = new Set(
  TOKEN_EXEMPT_OPS,
);

/** Derived: every subtype NOT in the exempt set requires a token. */
export const TOKEN_REQUIRED_SUBTYPES: ReadonlySet<DashboardSqliteSubtype> =
  new Set(
    ALL_DASHBOARD_SQLITE_SUBTYPES.filter((s) => !tokenExempt.has(s)),
  );

/** Subtypes whose confirmation UI is a full modal dialog (vs. inline confirm). */
export const MODAL_REQUIRED_SUBTYPES: ReadonlySet<DashboardSqliteSubtype> = new Set([
  'delete', 'migrate', 'cleanup_legacy', 'clear_all',
]);

// ============================================================================
// PBI 2026-09-06-01: confirm token scope binding for archive subtypes.
// The token previously bound only (action, id); archive operations are
// destructive through their PARAMETERS (cutoff / stagingName), so the token
// must additionally bind a hash over those parameters. The sender derives the
// hash from the payload before requesting the token, and the SW handler
// re-derives it from the actual incoming payload at verify time — a payload
// mutated in between fails the strict compare (fail-closed).
// ============================================================================

/** Which destructive parameters each archive subtype binds. Subtypes are
 * introduced by PBIs 2026-09-06-02/03/04/05; the mapping is defined here so the
 * verify path is in place before the first subtype lands.
 * Drift guard: every stagingName-carrying archive subtype MUST have a 'staging'
 * entry — see sqliteOperationSecurity-scope.test.ts. */
export const ARCHIVE_SCOPE_BY_SUBTYPE: Record<string, 'cutoff' | 'staging'> = {
  archive_create: 'cutoff',
  archive_preview: 'cutoff',
  archive_delete_by_staging: 'staging',
  archive_restore: 'staging',
  archive_restore_preview: 'staging',
  archive_export: 'staging',
  // PBI 2026-09-11-01: session subtypes are destructive through stagingName
  // (open/update/save mutate or lock the staging file; close frees it). Without
  // the binding, a token issued for stagingA replayed against stagingB.
  archive_open: 'staging',
  archive_update: 'staging',
  archive_save: 'staging',
  archive_close: 'staging',
  // archive_prepare_incoming / archive_cleanup carry no destructive parameters
  // (the server generates the staging name; cleanup sweeps orphans), so they
  // stay unbound — deriving a scope over nothing would be a no-op anyway.
  // Chunked restore session: chunk/commit/abort are
  // destructive through stagingName (append/replace/remove the staging file),
  // so a token issued for one session must not verify for another.
  // restore_begin carries no stagingName (the worker issues it) — unbound,
  // same rule as archive_prepare_incoming.
  restore_chunk: 'staging',
  restore_commit: 'staging',
  restore_abort: 'staging',
  // Chunked backup-download session (PBI 2026-12-02-03): chunk reads a
  // staging slice, finish/abort remove the staging file — same binding rule
  // as restore. backup_begin carries no stagingName (the worker issues it).
  backup_chunk: 'staging',
  backup_finish: 'staging',
  backup_abort: 'staging',
};

/**
 * Derive the scope hash for a dashboard SQLite request. Returns undefined for
 * subtypes without extra destructive parameters (existing flows unchanged).
 */
export async function deriveScopeHash(
  subtype: string,
  payload: Record<string, unknown> | undefined,
): Promise<string | undefined> {
  const kind = ARCHIVE_SCOPE_BY_SUBTYPE[subtype];
  if (!kind) return undefined;
  if (kind === 'cutoff') {
    // includeDeleted is a boolean on the wire (the validator rejects
    // non-booleans; PBI 2026-11-08-12): the old `as number | undefined`
    // cast lied about the shape. computeScopeHash stringifies parts, so
    // the digest is unchanged — only the type now matches reality.
    return computeScopeHash([
      payload?.cutoffMs as number | undefined,
      payload?.includeDeleted as boolean | undefined,
    ]);
  }
  return computeScopeHash([payload?.stagingName as string | undefined]);
}
