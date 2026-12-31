/**
 * collectionQueryV2.test.ts
 * PBI 2027-01-01-20: pure clause → storage query conversion and the shared V2
 * selection policy (fan-out cap, AND/OR windows, pin UNION, ids slices).
 */
import { describe, it, expect, vi } from 'vitest';
import {
  resolveClauseDayRange,
  resolveCollectionQueries,
  selectRecordsForCollection,
  toCollectionStorageQuery,
  type ClauseStorageQuery,
  type SelectRecordsForCollectionOptions,
} from '../collectionQueryV2.js';
import { localDayRangeFromDateString } from '../localDate.js';

interface Row {
  id: number;
}

function rows(ids: number[]): Row[] {
  return ids.map((id) => ({ id }));
}

describe('collectionQueryV2 — clause → storage query', () => {
  it('resolves a day clause through the shared local-day boundary', () => {
    const range = localDayRangeFromDateString('2026-11-01');
    expect(resolveClauseDayRange('2026-11-01')).toEqual(range);
    expect(resolveClauseDayRange(null)).toBeNull();
  });

  it('maps search/tag/date to the storage query and omits absent fields', () => {
    const range = localDayRangeFromDateString('2026-11-01');
    const full = toCollectionStorageQuery({ search: 'AI', tag: 'tools', date: '2026-11-01' });
    expect(full).toEqual({
      text: 'AI',
      tagFilter: 'tools',
      dateFrom: range.since,
      dateTo: range.until,
    });

    const bare = toCollectionStorageQuery({ search: '', tag: null, date: null });
    expect(bare).toEqual({});
    expect(Object.keys(bare)).toEqual([]);
  });

  it('resolves every clause of a V2 query through the same mapping', () => {
    const out = resolveCollectionQueries({
      clauses: [
        { search: 'AI', tag: 'tools', date: null },
        { search: '', tag: null, date: '2026-11-01' },
      ],
    });
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ text: 'AI', tagFilter: 'tools' });
    const range = localDayRangeFromDateString('2026-11-01');
    expect(out[1]).toEqual({ dateFrom: range.since, dateTo: range.until });
  });
});

describe('selectRecordsForCollection', () => {
  function baseOptions(
    overrides: Partial<SelectRecordsForCollectionOptions<Row>> = {},
  ): SelectRecordsForCollectionOptions<Row> {
    return {
      op: 'or',
      clauses: [{ text: 'alpha' }, { text: 'beta' }],
      pinnedIds: [],
      andClauseWindow: 2000,
      rowWindow: 200,
      idsFetchSliceSize: 200,
      idsFetchMode: 'missing',
      fetchClause: vi.fn(async (clause: ClauseStorageQuery) => ({
        ok: true as const,
        rows: clause.text === 'alpha' ? rows([1, 2]) : rows([2, 3]),
      })),
      fetchRowsByIds: vi.fn(async (ids: number[]) => ({ ok: true as const, rows: rows(ids) })),
      ...overrides,
    };
  }

  it('uses the AND window for and and the row window for or', async () => {
    const andFetch = vi.fn(async (clause: ClauseStorageQuery, _limit: number) => ({
      ok: true as const,
      rows: clause.text === 'alpha' ? rows([1, 2]) : rows([2, 3]),
    }));
    const andOutcome = await selectRecordsForCollection(baseOptions({ op: 'and', fetchClause: andFetch }));
    expect(andOutcome).toMatchObject({ ok: true });
    for (const call of andFetch.mock.calls) {
      expect(call[1]).toBe(2000);
    }

    const orFetch = vi.fn(async (clause: ClauseStorageQuery, _limit: number) => ({
      ok: true as const,
      rows: clause.text === 'alpha' ? rows([1, 2]) : rows([2, 3]),
    }));
    await selectRecordsForCollection(baseOptions({ op: 'or', fetchClause: orFetch }));
    for (const call of orFetch.mock.calls) {
      expect(call[1]).toBe(200);
    }
  });

  it('merges clause ids, unions pinned ids once and fetches only missing pins', async () => {
    const fetchRowsByIds = vi.fn(async (ids: number[]) => ({ ok: true as const, rows: rows(ids) }));
    const outcome = await selectRecordsForCollection(baseOptions({
      pinnedIds: [3, 9, 9],
      fetchRowsByIds,
    }));

    expect(outcome).toMatchObject({
      ok: true,
      selection: {
        mergedIds: [1, 2, 3],
        unionIds: [1, 2, 3, 9],
        selectedIds: [1, 2, 3, 9],
        missingIds: [],
      },
    });
    expect(fetchRowsByIds).toHaveBeenCalledTimes(1);
    expect(fetchRowsByIds).toHaveBeenCalledWith([9]);
  });

  it('counts ids the ids fetch does not return as missing (deleted pins)', async () => {
    const fetchRowsByIds = vi.fn(async () => ({ ok: true as const, rows: rows([]) }));
    const outcome = await selectRecordsForCollection(baseOptions({
      clauses: [{ text: 'alpha' }],
      pinnedIds: [1, 999],
      fetchRowsByIds,
    }));
    expect(outcome).toMatchObject({ ok: true, selection: { missingIds: [999] } });
    expect(fetchRowsByIds).toHaveBeenCalledWith([999]);
  });

  it('runs only the first clause past the fan-out cap and reports the pre-cap total', async () => {
    const clauses = Array.from({ length: 9 }, (_, i) => ({ text: `term-${i}` }));
    const fetchClause = vi.fn(async (clause: ClauseStorageQuery) => ({
      ok: true as const,
      rows: clause.text === 'alpha' ? rows([1, 2]) : rows([2, 3]),
    }));
    const outcome = await selectRecordsForCollection(baseOptions({
      clauses,
      maxFanoutClauses: 8,
      fetchClause,
    }));

    expect(fetchClause).toHaveBeenCalledTimes(1);
    expect(fetchClause).toHaveBeenCalledWith(clauses[0], 200);
    expect(outcome).toMatchObject({
      ok: true,
      selection: { fanoutCapped: true, totalClauses: 9 },
    });
  });

  it('slices ids fetches by the wire cap and deduplicates the union before fetch', async () => {
    const many = Array.from({ length: 205 }, (_, i) => i + 1);
    const fetchRowsByIds = vi.fn(async (ids: number[]) => ({ ok: true as const, rows: rows(ids) }));
    const outcome = await selectRecordsForCollection(baseOptions({
      clauses: [],
      pinnedIds: many,
      idsFetchMode: 'all',
      fetchRowsByIds,
    }));

    expect(fetchRowsByIds).toHaveBeenCalledTimes(2);
    expect((fetchRowsByIds.mock.calls[0]?.[0] as number[])).toHaveLength(200);
    expect((fetchRowsByIds.mock.calls[1]?.[0] as number[])).toEqual([201, 202, 203, 204, 205]);
    expect(outcome).toMatchObject({ ok: true, selection: { selectedIds: many, missingIds: [] } });
  });

  it('propagates clause and ids-fetch failures with their messages', async () => {
    const clauseFailure = await selectRecordsForCollection(baseOptions({
      fetchClause: vi.fn(async () => ({ ok: false as const, error: 'clause failed' })),
    }));
    expect(clauseFailure).toEqual({ ok: false, error: 'clause failed' });

    const idsFailure = await selectRecordsForCollection(baseOptions({
      pinnedIds: [9],
      fetchRowsByIds: vi.fn(async () => ({ ok: false as const, error: 'ids failed' })),
    }));
    expect(idsFailure).toEqual({ ok: false, error: 'ids failed' });
  });
});
