/**
 * collectionHistoryQuery.ts
 * v2 collection execution for the history list (PBI 2026-11-02-07).
 *
 * Single collection-execution seam behind the `queryHistory` injection
 * (PBI 18): parse (`parseCollectionQueryV2`), merge (`mergeClauseResults`)
 * and order (`orderCollectionRows`) are all reached through this module —
 * the model never imports the canonical shape module directly — so fan-out
 * and UNION/intersect meaning cannot drift per caller. The re-exports below
 * are move-only; v2 SQL meaning, caps and ordering are unchanged.
 *
 * The deleted v1 `applyCollection` list path is NOT here: v1 saves migrate
 * on read to the collections draft (`buildMigratedCollectionHandoff` in
 * historyHandoff.ts).
 *
 *   1. parse via `parseCollectionQueryV2` (fail-closed to empty),
 *   2. resolve each clause to storage options (`resolveCollectionQueries`),
 *   3. fan out: one `queryHistory` call per clause (DI, defaults to real),
 *   4. merge per-clause id sets (`mergeClauseResults`) UNION the pinned ids,
 *   5. one ids-filtered re-fetch per MAX_QUERY_IDS slice for ids no clause
 *      returned (ids IN (...) + LIMIT/OFFSET in SQL, via the queryHistory
 *      `ids` option through the records query),
 *      still-missing ids are deleted-missing and excluded (counted, never
 *      an error),
 *   6. order by created_at, slice to MAX_COLLECTION_ROWS with a notice.
 *
 * Sorting is ALWAYS created_at-based. Rank is per-clause FTS5 output and
 * meaningless across clauses, so `relevance` is never applied here even when
 * a clause ran a text search — every fan-out call requests created_at order
 * explicitly (queryHistory would otherwise default text searches to rank).
 */
import { queryHistory, isServiceError } from './sqliteHistoryQuery.js';
import type { BrowsingLogEntry } from './sqliteHistoryQuery.js';
import { resolveCollectionQueries } from './collectionScopeResolver.js';
import {
  parseCollectionQueryV2,
  mergeClauseResults,
  selectRecordsForCollection,
} from '../../../utils/collectionQueryV2.js';
// PBI 18 single-seam re-exports: parse + merge + order (orderCollectionRows
// is defined below) are consumed through this module only. Move-only.
export { parseCollectionQueryV2, mergeClauseResults };
export type { CollectionQueryV2, CollectionClause } from '../../../utils/collectionQueryV2.js';
import { MAX_AND_CLAUSE_WINDOW, MAX_COLLECTION_FANOUT, MAX_COLLECTION_ROWS, MAX_QUERY_IDS } from '../../../utils/limits.js';
import { pickDefined } from '../../../utils/objectUtils.js';

/**
 * Warning payload for the history list. `null` means the collection applied
 * cleanly; otherwise the panel shows the notice next to the count.
 */
export interface CollectionWarning {
  /** True when clauses exceeded MAX_COLLECTION_FANOUT (first clause only ran). */
  fanoutCapped: boolean;
  /** Clauses the stored collection carried (before the fan-out cap). */
  totalClauses: number;
  /** True when the merged set exceeded MAX_COLLECTION_ROWS (head kept). */
  truncated: boolean;
  /** Pinned ids with no returned row (deleted-missing), excluded from the list. */
  missingCount: number;
  /** Rows kept for the list. */
  shownCount: number;
  /** Merged rows before truncation. */
  fullCount: number;
}

export interface CollectionHistoryResult {
  /** Merged rows, created_at-ordered, already sliced to MAX_COLLECTION_ROWS. */
  rows: BrowsingLogEntry[];
  /** Rows available for paging (== rows.length; drives the page control). */
  total: number;
  warning: CollectionWarning | null;
}

export type CollectionHistoryOutcome =
  | { data: CollectionHistoryResult }
  | { error: string };

/** Sort direction for the merged list; relevance is not a member on purpose. */
export type CollectionHistorySortDir = 'ASC' | 'DESC';

/** Created_at ordering for merged collection rows (created_at primary, id ascending always as tie-break — direction never flips the tie-break). Exported so the model can re-sort the cached set when the sort direction changes without re-running the fan-out. */
export function orderCollectionRows(
  rows: BrowsingLogEntry[],
  dir: CollectionHistorySortDir,
): BrowsingLogEntry[] {
  const sign = dir === 'ASC' ? 1 : -1;
  return [...rows].sort((a, b) =>
    a.created_at === b.created_at ? a.id - b.id : sign * (a.created_at - b.created_at),
  );
}

/**
 * Execute a v2 collection against the history list.
 *
 * @param rawQuery the stored collection query (v2 or legacy flat shape —
 *   parseCollectionQueryV2 reads both, so a collapsed single-clause
 *   collection lands here too).
 * @param runQuery per-clause query seam (defaults to the real queryHistory;
 *   tests inject a fake — same DI shape as the model's runQueryHistory).
 */
export async function resolveCollectionHistory(
  rawQuery: unknown,
  runQuery: typeof queryHistory = queryHistory,
  opts: { sortDir?: CollectionHistorySortDir } = {},
): Promise<CollectionHistoryOutcome> {
  const sortDir = opts.sortDir ?? 'DESC';
  const parsed = parseCollectionQueryV2(rawQuery);
  if (parsed.clauses.length === 0 && parsed.ids.length === 0) {
    return { data: { rows: [], total: 0, warning: null } };
  }

  // Shared V2 selection policy (PBI 2027-01-01-20): AND/OR clause windows,
  // fan-out cap (first clause only), merge (UNION for or / intersection for
  // and), UNION with pinned ids, then a real ids-filtered fetch for ids no
  // clause returned (sliced to MAX_QUERY_IDS per call so an over-long pin
  // list never trips the wire cap). A failed clause or pin query propagates
  // as an error; ids with no returned row are deleted-missing and excluded.
  const selectionOutcome = await selectRecordsForCollection<BrowsingLogEntry>({
    op: parsed.op,
    clauses: resolveCollectionQueries(parsed),
    pinnedIds: parsed.ids,
    andClauseWindow: MAX_AND_CLAUSE_WINDOW,
    rowWindow: MAX_COLLECTION_ROWS,
    maxFanoutClauses: MAX_COLLECTION_FANOUT,
    fanoutClausesWhenCapped: 1,
    idsFetchSliceSize: MAX_QUERY_IDS,
    idsFetchMode: 'missing',
    fetchClause: async (clause, limit) => {
      const result = await runQuery({
        limit,
        offset: 0,
        sortBy: 'created_at',
        sortDir,
        ...pickDefined({
          search: clause.text,
          tagFilter: clause.tagFilter,
          since: clause.dateFrom,
          until: clause.dateTo,
        }),
      });
      if (isServiceError(result)) return { ok: false, error: result.error };
      return { ok: true, rows: result.data.rows };
    },
    fetchRowsByIds: async (ids) => {
      const result = await runQuery({
        limit: ids.length,
        offset: 0,
        sortBy: 'created_at',
        sortDir,
        ids,
      });
      if (isServiceError(result)) return { ok: false, error: result.error };
      return { ok: true, rows: result.data.rows };
    },
  });
  if (!selectionOutcome.ok) {
    return { error: selectionOutcome.error };
  }
  const { selection } = selectionOutcome;
  const { fanoutCapped, totalClauses, unionIds: wanted, rowsById, missingIds } = selection;
  const missingCount = missingIds.length;

  // UNION semantics (report contract, PBI 2026-11-02-04): clause ids plus
  // pinned ids. Sort before slicing so truncation keeps the newest/oldest
  // head instead of an arbitrary clause order.
  const rows = orderCollectionRows(
    wanted.flatMap((id) => (rowsById.has(id) ? [rowsById.get(id)!] : [])),
    sortDir,
  );
  const fullCount = rows.length;
  // C-#10: AND + fanoutCapped runs the first clause only, so the merged set
  // is a SUPERSET of the true intersection — asserting truncation from it
  // over-reports when the full AND would fit. The full union cannot be
  // judged without running every clause (the cap's whole point), so the
  // fanout notice carries the approximation instead of a truncation claim.
  // OR needs no twin: a partial union is a subset, so a capped excess
  // entails a true excess.
  const truncated = fanoutCapped && parsed.op === 'and' ? false : fullCount > MAX_COLLECTION_ROWS;
  const kept = truncated ? rows.slice(0, MAX_COLLECTION_ROWS) : rows;
  const warning: CollectionWarning | null =
    fanoutCapped || truncated || missingCount > 0
      ? {
          fanoutCapped,
          totalClauses,
          truncated,
          missingCount,
          shownCount: kept.length,
          fullCount,
        }
      : null;
  return { data: { rows: kept, total: kept.length, warning } };
}
