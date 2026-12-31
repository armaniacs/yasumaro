/**
 * collectionQueryV2.ts
 *
 * Canonical condition-shape logic for named saved collections (V2).
 *
 * Hoisted from src/dashboard/panels/asyncData/savedCollectionQuery.ts
 * (PBI 2026-11-02-02): the background ask-history scope normalizer
 * (src/messaging/responseCanonical.ts) must resolve the same V2 shape the
 * panel saves, but neither messaging nor background may import from the
 * dashboard layer. This module is the single owner — the dashboard module
 * re-exports it, so the panel and the background cannot drift.
 *
 * Pure: no DOM, no chrome, no storage — unit-testable as-is.
 *
 * 縮退の出口: an unknown stored shape fails closed to the empty condition, so
 * a corrupted query degrades to "no conditions" instead of poisoning recall.
 */

import { MAX_QUERY_IDS, MAX_SEARCH_QUERY_LENGTH } from './limits.js';
import { localDayRangeFromDateString } from './localDate.js';

export interface CollectionClause {
  search: string;
  tag: string | null;
  date: string | null;
}

export interface CollectionQueryV2 {
  version: 2;
  op: 'and' | 'or';
  clauses: CollectionClause[];
  ids: number[];
}

function readClause(raw: unknown): CollectionClause | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown): string | null =>
    typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
  // S-#4: per-field string ceiling. Clause text feeds the same FTS/LIKE
  // machinery the DASHBOARD_SQLITE search row caps at
  // MAX_SEARCH_QUERY_LENGTH, but a stored clause crosses no wire gate — so
  // the normalizer truncates instead of rejecting. Truncation keeps the
  // clause enforceable (dropping it would widen an AND), and legitimate
  // inputs sit orders of magnitude below the cap.
  const cap = (v: string): string =>
    v.length > MAX_SEARCH_QUERY_LENGTH ? v.slice(0, MAX_SEARCH_QUERY_LENGTH) : v;
  const search = cap(str(r['search']) ?? '');
  const tagRaw = str(r['tag']);
  const tag = tagRaw === null ? null : cap(tagRaw);
  const dateRaw = str(r['date']);
  const date = dateRaw === null ? null : cap(dateRaw);
  if (search === '' && tag === null && date === null) return null;
  return { search, tag, date };
}

export function parseCollectionQueryV2(raw: unknown): CollectionQueryV2 {
  if (typeof raw !== 'object' || raw === null) return { version: 2, op: 'and', clauses: [], ids: [] };
  const r = raw as Record<string, unknown>;
  const ids = Array.isArray(r['ids'])
    ? (r['ids'] as unknown[])
        .filter((v): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0)
        .slice(0, MAX_QUERY_IDS)
    : [];
  if (Array.isArray(r['clauses'])) {
    const clauses = (r['clauses'] as unknown[]).flatMap((c) => {
      const clause = readClause(c);
      return clause === null ? [] : [clause];
    });
    const op = r['op'] === 'or' ? 'or' : 'and';
    return { version: 2, op, clauses, ids };
  }
  const single = readClause(r);
  return { version: 2, op: 'and', clauses: single === null ? [] : [single], ids };
}

/**
 * Merge per-clause id sets by the collection combinator (PBI 2026-11-02-04
 * UNION semantics for the research report): 'or' unions, 'and'
 * intersects. Single owner — the dashboard resolver re-exports this, and
 * the background report generator imports it from here, so background never
 * imports from the dashboard layer.
 */
export function mergeClauseResults(idSets: number[][], op: 'and' | 'or'): number[] {
  if (idSets.length === 0) return [];
  if (op === 'or') {
    return [...new Set(idSets.flat())].sort((a, b) => a - b);
  }
  const first = new Set(idSets[0]);
  for (const s of idSets.slice(1)) {
    const rest = new Set(s);
    for (const id of [...first]) {
      if (!rest.has(id)) first.delete(id);
    }
  }
  return [...first].sort((a, b) => a - b);
}

/**
 * Inclusive local-day range for a stored V2 clause date (`YYYY-MM-DD`), or
 * null when the clause carries no date. Single owner for the date boundary so
 * preview, history, report and ask-scope matching cannot drift (PBI
 * 2027-01-01-20). `localDayRangeFromDateString` keeps the calendar math.
 */
export function resolveClauseDayRange(date: string | null): { since: number; until: number } | null {
  if (date === null) return null;
  const range = localDayRangeFromDateString(date);
  return { since: range.since, until: range.until };
}

/** Storage-layer filter shape one V2 clause resolves to. */
export interface ClauseStorageQuery {
  text?: string;
  tagFilter?: string;
  dateFrom?: number;
  dateTo?: number;
}

/**
 * Map one V2 clause to its storage query options. The single conversion used
 * by preview counts, history fan-out and the dashboard resolver.
 */
export function toCollectionStorageQuery(clause: CollectionClause): ClauseStorageQuery {
  const out: ClauseStorageQuery = {};
  if (clause.search !== '') out.text = clause.search;
  if (clause.tag !== null) out.tagFilter = clause.tag;
  const range = resolveClauseDayRange(clause.date);
  if (range !== null) {
    out.dateFrom = range.since;
    out.dateTo = range.until;
  }
  return out;
}

/** Resolve every clause of a V2 query through the one clause mapping. */
export function resolveCollectionQueries(
  query: Pick<CollectionQueryV2, 'clauses'> & Partial<CollectionQueryV2>,
): ClauseStorageQuery[] {
  return query.clauses.map(toCollectionStorageQuery);
}

/** One slice-or-clause fetch outcome used by {@link selectRecordsForCollection}. */
export type CollectionFetchOutcome<TRow> =
  | { ok: true; rows: TRow[] }
  | { ok: false; error: string };

export interface SelectRecordsForCollectionOptions<TRow extends { id?: number }> {
  /** Per-clause query seam: fetch matching rows in backend order for `limit`. */
  fetchClause: (clause: ClauseStorageQuery, limit: number) => Promise<CollectionFetchOutcome<TRow>>;
  /** Ids query seam: fetch rows for one slice of ids. */
  fetchRowsByIds: (ids: number[]) => Promise<CollectionFetchOutcome<TRow>>;
  op: 'and' | 'or';
  clauses: ClauseStorageQuery[];
  pinnedIds: number[];
  /** Per-clause window for AND (intersection honesty against pre-slicing). */
  andClauseWindow: number;
  /** Per-clause window for OR (a union cannot lose matches to a pre-slice). */
  rowWindow: number;
  /** Trip the fan-out cap when clauses exceed this threshold; undefined = no cap. */
  maxFanoutClauses?: number;
  /** Clauses actually executed once the fan-out cap trips (default 1, first clause). */
  fanoutClausesWhenCapped?: number;
  /** Wire cap for one ids query (pins/chunked final fetch). */
  idsFetchSliceSize: number;
  /** Derive the ids to fetch from the deduped pin UNION (e.g. sort + pre-slice). */
  selectIds?: (unionIds: number[]) => number[];
  /**
   * 'missing' fetches only UNION ids no clause returned (history pins);
   * 'all' fetches every selected id through the ids seam (report final fetch).
   */
  idsFetchMode: 'missing' | 'all';
}

export interface CollectionSelection<TRow extends { id?: number }> {
  /** Clauses the stored query carried before the fan-out cap. */
  totalClauses: number;
  /** True when clauses exceeded `maxFanoutClauses` and only the first ran. */
  fanoutCapped: boolean;
  /** Merged per-clause id set (UNION for or, intersection for and). */
  mergedIds: number[];
  /** Merged ids UNION pinned ids, deduplicated (before `selectIds`). */
  unionIds: number[];
  /** Ids selected for row resolution (after `selectIds`). */
  selectedIds: number[];
  /** Rows returned by `fetchRowsByIds` in call/response order. */
  fetchedRows: TRow[];
  /** Known rows keyed by id: clause rows first, then ids-fetch rows. */
  rowsById: Map<number, TRow>;
  /** Selected ids that no fetch returned (deleted pins / vanished rows). */
  missingIds: number[];
}

export type SelectRecordsForCollectionOutcome<TRow extends { id?: number }> =
  | { ok: true; selection: CollectionSelection<TRow> }
  | { ok: false; error: string };

/**
 * Shared V2 collection selection policy (PBI 2027-01-01-20): fan out clauses
 * (AND vs OR window), merge per-clause id sets, UNION pinned ids, then fetch
 * selected/missing ids in wire-cap slices. Callers keep their own caps
 * (`maxFanoutClauses`, `selectIds`), row ordering and response shaping.
 * Fetch failures propagate as `{ ok: false, error }` unchanged.
 */
export async function selectRecordsForCollection<TRow extends { id?: number }>(
  options: SelectRecordsForCollectionOptions<TRow>,
): Promise<SelectRecordsForCollectionOutcome<TRow>> {
  const totalClauses = options.clauses.length;
  const maxClauses = options.maxFanoutClauses;
  const fanoutCapped = maxClauses !== undefined && totalClauses > maxClauses;
  const effectiveClauses = fanoutCapped
    ? options.clauses.slice(0, options.fanoutClausesWhenCapped ?? 1)
    : options.clauses;
  const clauseLimit = options.op === 'and' ? options.andClauseWindow : options.rowWindow;

  const rowsById = new Map<number, TRow>();
  const idSets: number[][] = [];
  for (const clause of effectiveClauses) {
    const result = await options.fetchClause(clause, clauseLimit);
    if (!result.ok) return { ok: false, error: result.error };
    for (const row of result.rows) {
      if (row.id !== undefined && !rowsById.has(row.id)) rowsById.set(row.id, row);
    }
    idSets.push(
      result.rows
        .filter((row): row is TRow & { id: number } => row.id !== undefined)
        .map((row) => row.id),
    );
  }

  const mergedIds = mergeClauseResults(idSets, options.op);
  const unionIds = [...new Set([...mergedIds, ...options.pinnedIds])];
  const selectedIds = options.selectIds ? options.selectIds(unionIds) : unionIds;

  const idsToFetch =
    options.idsFetchMode === 'missing'
      ? selectedIds.filter((id) => !rowsById.has(id))
      : selectedIds;
  const sliceSize = Math.max(1, options.idsFetchSliceSize);
  const fetchedRows: TRow[] = [];
  for (let start = 0; start < idsToFetch.length; start += sliceSize) {
    const slice = idsToFetch.slice(start, start + sliceSize);
    const result = await options.fetchRowsByIds(slice);
    if (!result.ok) return { ok: false, error: result.error };
    for (const row of result.rows) {
      fetchedRows.push(row);
      if (row.id !== undefined && !rowsById.has(row.id)) rowsById.set(row.id, row);
    }
  }

  const fetchedIds = new Set(
    fetchedRows
      .map((row) => row.id)
      .filter((id): id is number => id !== undefined),
  );
  const missingIds = idsToFetch.filter((id) => !fetchedIds.has(id));

  return {
    ok: true,
    selection: {
      totalClauses,
      fanoutCapped,
      mergedIds,
      unionIds,
      selectedIds,
      fetchedRows,
      rowsById,
      missingIds,
    },
  };
}
