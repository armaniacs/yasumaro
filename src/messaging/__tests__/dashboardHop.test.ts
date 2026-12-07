/**
 * dashboardHop.test.ts
 * Golden pin for the dashboard-hop single owner (PBI 2026-12-06-05, Wave 0).
 *
 * The pin freezes two things that must change only by loud, reviewed edits:
 * 1. Resolution: every op with a dashboard path resolves through
 *    `dashboardHopFor` to the SAME triple object its row carries (reference
 *    equality) — the runner cannot re-spell or wrap the row behind its back.
 * 2. Effective policy: the retry/timeout values per op. Only records/search
 *    retry at the dashboard level; every other op is a single attempt with
 *    the hop-default 10s timeout. A per-op budget change shows up here.
 */

import { describe, it, expect } from 'vitest';
import { dashboardHopFor, archiveDashboardHop } from '../dashboardHop.js';
import {
  SQLITE_WIRE_TABLE,
  DASHBOARD_SERVICE_TABLE,
} from '../sqliteWireTable.js';
import { ARCHIVE_WIRE_TABLE, ARCHIVE_DESCRIPTORS } from '../archiveWireTable.js';
import { DASHBOARD_SQLITE_TIMEOUT_MS } from '../sendRetryDefaults.js';

describe('dashboardHopFor — single-owner resolution (PBI 2026-12-06-05)', () => {
  it('resolves every wire-row dashboard block to the identical triple', () => {
    const wireRows = SQLITE_WIRE_TABLE.filter((row) => row.dashboard !== null);
    expect(wireRows.length).toBe(7);
    for (const row of wireRows) {
      const hop = dashboardHopFor(row.op);
      expect(hop, `op ${row.op}`).toBeDefined();
      expect(hop?.subtype, `op ${row.op}`).toBe(row.dashboard?.subtype);
      expect(hop?.defaultError, `op ${row.op}`).toBe(row.dashboard?.defaultError);
      // Reference equality: the hop IS the row's triple, not a copy or wrap.
      expect(hop).toBe(row.dashboard ?? undefined);
    }
  });

  it('resolves every service-table row to the identical triple', () => {
    expect(DASHBOARD_SERVICE_TABLE.length).toBe(18);
    for (const row of DASHBOARD_SERVICE_TABLE) {
      const hop = dashboardHopFor(row.op);
      expect(hop, `op ${row.op}`).toBeDefined();
      expect(hop?.subtype, `op ${row.op}`).toBe(row.subtype);
      expect(hop?.defaultError, `op ${row.op}`).toBe(row.defaultError);
      // Reference equality: the hop IS the row, not a copy or wrap.
      expect(hop).toBe(row);
    }
  });

  it('resolves every archive op through the row adapter (no dashboard retry)', () => {
    expect(ARCHIVE_WIRE_TABLE.length).toBe(14);
    for (const entry of ARCHIVE_WIRE_TABLE) {
      const hop = dashboardHopFor(entry.op);
      expect(hop, `op ${entry.op}`).toBeDefined();
      expect(hop?.subtype, `op ${entry.op}`).toBe(entry.subtype);
      expect(hop?.defaultError, `op ${entry.op}`).toBe(entry.defaultError);
      expect(hop?.retry, `op ${entry.op}`).toBeUndefined();
      expect(typeof hop?.serviceDecode, `op ${entry.op}`).toBe('function');
      // Reference identity: the resolver returns the memoized adapter triple,
      // not a fresh wrap per call.
      expect(hop).toBe(archiveDashboardHop(entry));
      expect(dashboardHopFor(entry.op)).toBe(hop);
    }
    // The adapter covers every archive row: descriptor map and wire table agree.
    expect(Object.keys(ARCHIVE_DESCRIPTORS).length).toBe(14);
  });

  it('returns undefined for unknown ops (service fails closed)', () => {
    expect(dashboardHopFor('no_such_op')).toBeUndefined();
    expect(dashboardHopFor('')).toBeUndefined();
  });

  it('freezes the dashboard-level retry set', () => {
    // update/delete/toggleStar carry an explicit single attempt (pins the
    // Required<> driven-row assert); records/search tolerate one retry
    // (SQLite init timing). Everything else is absent (gateway default).
    const retrying: Record<string, unknown> = {};
    for (const row of SQLITE_WIRE_TABLE) {
      const hop = dashboardHopFor(row.op);
      if (hop?.retry !== undefined) retrying[row.op] = hop.retry;
    }
    for (const row of DASHBOARD_SERVICE_TABLE) {
      const hop = dashboardHopFor(row.op);
      if (hop?.retry !== undefined) retrying[row.op] = hop.retry;
    }
    for (const entry of ARCHIVE_WIRE_TABLE) {
      const hop = dashboardHopFor(entry.op);
      expect(hop?.retry, `op ${entry.op}`).toBeUndefined();
    }
    expect(retrying).toEqual({
      update: { retryAttempts: 1 },
      delete: { retryAttempts: 1 },
      toggleStar: { retryAttempts: 1 },
      records: { retryAttempts: 2, retryDelayMs: 1000 },
      search: { retryAttempts: 2, retryDelayMs: 1000 },
    });
  });

  it('freezes the effective timeout: every dashboard op uses the hop default', () => {
    // insert/insertBatch/insertAuditLog have no dashboard path (dashboard:
    // null) and resolve to undefined — counted here to keep the total loud.
    const ops = [
      ...SQLITE_WIRE_TABLE.map((row) => row.op),
      ...DASHBOARD_SERVICE_TABLE.map((row) => row.op),
      ...ARCHIVE_WIRE_TABLE.map((entry) => entry.op),
    ];
    expect(ops.length).toBe(42);
    const unresolved = ops.filter((op) => dashboardHopFor(op) === undefined);
    expect(unresolved.sort()).toEqual(['insert', 'insertAuditLog', 'insertBatch']);
    for (const op of ops) {
      const hop = dashboardHopFor(op);
      if (!hop) continue;
      const effective = hop.timeoutMs ?? DASHBOARD_SQLITE_TIMEOUT_MS;
      expect(effective, `op ${op}`).toBe(10_000);
    }
  });
});
