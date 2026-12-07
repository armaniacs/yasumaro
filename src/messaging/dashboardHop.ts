/**
 * dashboardHop.ts
 * Single owner of the dashboard-hop triple (PBI 2026-12-06-05, Wave 0).
 *
 * Every DASHBOARD_SQLITE op used to resolve its dashboard hop in
 * dashboardSqliteService.resolveClientRow, which re-spelled the same
 * three-way choice (wire row dashboard block / archive row / service row)
 * every layer needed. That private re-spelling is now this module:
 * `dashboardHopFor(op)` is the one resolution every consumer — the service
 * runner and the contract-derived test fakes — shares, so the resolution
 * itself cannot drift between production and tests.
 *
 * Layer note (LAYERS.md precondition for PBI 05): this module stays neutral.
 * The triple operates on the loose wire field set both sides already agree
 * on and never imports background/dashboard/offscreen types. Precise per-op
 * payload/result types stay with the runner in the dashboard tier
 * (dashboardSqliteService.ts), which narrows the `unknown` decode result.
 * Archive backend specifics (backendMethod/backendArgs/project) stay in
 * ARCHIVE_WIRE_TABLE; only the dashboard triple is adapted here, and
 * archive ops never retry from the dashboard (no retry field, single
 * attempt) — the transport-level replay policy stays in
 * transportRetryPolicy.ts, a different hop with different semantics.
 *
 * Explicitly out of scope (PBI 05 security condition): validators, the
 * confirmToken/scopeHash gate, and staging lifecycle. This module moves no
 * policy, only the lookup.
 */

import type { DashboardSqliteSubtype } from './sqliteOperationSecurity.js';
import type { DashboardRetryPolicy } from './sqliteWireTable.js';
import {
  sqliteWireFor,
  dashboardServiceWireFor,
} from './sqliteWireTable.js';
import { archiveWireFor, isArchiveOpType } from './archiveWireTable.js';

/**
 * The dashboard-hop triple: routing discriminator, fallback message, and
 * the wire-to-public decode, plus the row-owned retry. Resolved per op by
 * `dashboardHopFor` and executed dumbly by the gateway (PBI 05 Wave 1).
 */
export interface DashboardHopSpec {
  /** DASHBOARD_SQLITE subtype (snake_case twin of op). */
  subtype: DashboardSqliteSubtype;
  /** Dashboard fallback message when the failure carries no reason. */
  defaultError: string;
  /** Decodes the dashboard wire success shape into the public value. */
  serviceDecode: (response: { success: true } & Record<string, unknown>) => unknown;
  /**
   * Row-owned retry; absent means a single attempt (the gateway default).
   * Only the read paths that tolerate a retry (records/search) carry it —
   * callers never pass retry flags.
   */
  retry?: DashboardRetryPolicy;
  /**
   * Per-op timeout override (ms). Absent means the hop default
   * (DASHBOARD_SQLITE_TIMEOUT_MS). Every row is absent today — the field
   * exists so a future per-op budget needs no shape change. The golden pin
   * (dashboardHop.test.ts) freezes the effective value per op, so adding a
   * per-op budget is a loud, reviewed edit.
   */
  timeoutMs?: number;
}

/**
 * Resolve an op key to its dashboard-hop triple. Returns undefined for
 * unknown ops (the service runner fails closed on undefined — it throws
 * instead of sending a default).
 *
 * Resolution order mirrors the runner it replaces: query/mutate wire row
 * dashboard block first, then the archive adapter, then the service table.
 */
export function dashboardHopFor(op: string): DashboardHopSpec | undefined {
  const wireDashboard = sqliteWireFor(op)?.dashboard;
  if (wireDashboard) return wireDashboard;
  if (isArchiveOpType(op)) {
    const entry = archiveWireFor(op);
    // Row owns the decode (offscreenGateway references the same row — the
    // former ARCHIVE_GATEWAY_DECODERS copy is gone). Archive ops never
    // retry from the dashboard: no retry field, single attempt.
    if (entry) {
      return {
        subtype: entry.subtype,
        defaultError: entry.defaultError,
        serviceDecode: (response) => entry.decodeResponse(response),
      };
    }
    return undefined;
  }
  return dashboardServiceWireFor(op) ?? undefined;
}
