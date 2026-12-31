/**
 * collectionQuerySsotParity.test.ts (PBI 2027-01-01-20)
 *
 * Parity and boundary pins for the shared V2 collection query policy:
 * - history and research report return the same rows/order for the same scope
 *   (caps aside), including AND window boundary, pin UNION, deleted pins and
 *   empty union contracts (missingCount vs excludedCount / no_records)
 * - preview count and history use the same clause → storage query mapping
 * - date boundaries match the shared resolveClauseDayRange helper (ask scope too)
 */
import { describe, it, expect, vi } from 'vitest';
import { resolveCollectionHistory } from '../dashboard/panels/asyncData/collectionHistoryQuery.js';
import type { UnifiedHistoryQueryOptions } from '../dashboard/panels/asyncData/sqliteHistoryQuery.js';
import { previewClauseCounts } from '../dashboard/panels/asyncData/collectionClausePreview.js';
import { matchesCollectionScope } from '../background/askEvidence.js';
import { normalizeCollectionScope } from '../messaging/responseCanonical.js';
import type { ResearchReportClause, ResearchReportScope } from '../messaging/responseCanonical.js';
import {
  createResearchReportGenerator,
  AND_CLAUSE_WINDOW,
  REPORT_MAX_RECORDS,
  type ResearchReportGeneratorDeps,
} from '../background/researchReportGenerator.js';
import { localDayRangeFromDateString } from '../utils/localDate.js';
import {
  parseCollectionQueryV2,
  resolveClauseDayRange,
  resolveCollectionQueries,
  type ClauseStorageQuery,
} from '../utils/collectionQueryV2.js';
import type { BrowsingLogEntry } from '../utils/sqlite-types.js';

type FakeRow = BrowsingLogEntry & { summary: string; tags: string };

function row(id: number, title: string, createdAt: number, tags = 'tools'): FakeRow {
  return {
    id,
    title,
    url: `https://example.com/${id}`,
    created_at: createdAt,
    tags,
    summary: `summary ${id}`,
  };
}

interface Criteria {
  text?: string;
  tag?: string;
  since?: number;
  until?: number;
  ids?: number[];
}

/** Minimal in-memory query semantics shared by both fake query seams. */
function filterDataset(
  dataset: FakeRow[],
  criteria: Criteria,
  dir: 'ASC' | 'DESC',
  limit: number,
): FakeRow[] {
  const matched = dataset.filter((r) => {
    if (criteria.ids !== undefined) return criteria.ids.includes(r.id);
    if (criteria.text !== undefined) {
      const haystack = `${r.title ?? ''} ${r.url} ${r.summary}`;
      if (!haystack.includes(criteria.text)) return false;
    }
    if (criteria.tag !== undefined && !r.tags.includes(criteria.tag)) return false;
    if (criteria.since !== undefined && r.created_at < criteria.since) return false;
    if (criteria.until !== undefined && r.created_at > criteria.until) return false;
    return true;
  });
  const sign = dir === 'ASC' ? 1 : -1;
  return [...matched]
    .sort((a, b) => (a.created_at === b.created_at ? a.id - b.id : sign * (a.created_at - b.created_at)))
    .slice(0, limit);
}

function makeHistoryQuery(dataset: FakeRow[]) {
  const calls: UnifiedHistoryQueryOptions[] = [];
  const run = async (options: UnifiedHistoryQueryOptions) => {
    calls.push(options);
    const criteria: Criteria = {};
    if (options.search !== undefined) criteria.text = options.search;
    if (options.tagFilter !== undefined) criteria.tag = options.tagFilter;
    if (options.since !== undefined) criteria.since = options.since;
    if (options.until !== undefined) criteria.until = options.until;
    if (options.ids !== undefined) criteria.ids = options.ids;
    const rows = filterDataset(dataset, criteria, options.sortDir ?? 'DESC', options.limit);
    return { data: { rows, total: rows.length } };
  };
  return { run, calls };
}

function makeReport(dataset: FakeRow[]) {
  const query = vi.fn(async (q: Record<string, unknown>) => {
    const criteria: Criteria = {};
    if (typeof q['text'] === 'string') criteria.text = q['text'];
    if (typeof q['tag'] === 'string') criteria.tag = q['tag'];
    if (typeof q['dateFrom'] === 'number') criteria.since = q['dateFrom'];
    if (typeof q['dateTo'] === 'number') criteria.until = q['dateTo'];
    if (Array.isArray(q['ids'])) criteria.ids = q['ids'] as number[];
    const dir = q['orderDir'] === 'DESC' ? 'DESC' : 'ASC';
    const limit = typeof q['limit'] === 'number' ? q['limit'] : dataset.length;
    const rows = filterDataset(dataset, criteria, dir, limit);
    return { success: true, data: { rows, total: rows.length } };
  });
  const downloadMarkdown = vi.fn(async (_content: string, _filename: string, _exportPath: string) => true);
  const generator = createResearchReportGenerator({
    sqliteClient: { query },
    obsidian: { appendToDailyNote: vi.fn(async () => undefined) },
    downloadMarkdown,
    repo: { get: vi.fn(async () => 'Yasumaro') },
    isConsentGranted: vi.fn(async () => true),
  } as unknown as ResearchReportGeneratorDeps);
  return { generator, query, downloadMarkdown };
}

/** Mirrors the panel's collection → report scope shaping using the shared resolver. */
function toReportScope(raw: unknown): ResearchReportScope {
  const parsed = parseCollectionQueryV2(raw);
  const clauses = resolveCollectionQueries(parsed)
    .map((resolved) => {
      const clause: ResearchReportClause = {};
      if (resolved.text !== undefined) clause.search = resolved.text;
      if (resolved.tagFilter !== undefined) clause.tag = resolved.tagFilter;
      if (resolved.dateFrom !== undefined) clause.since = resolved.dateFrom;
      if (resolved.dateTo !== undefined) clause.until = resolved.dateTo;
      return clause;
    })
    .filter((clause) => Object.keys(clause).length > 0);
  if (clauses.length === 0) return parsed.ids.length > 0 ? { ids: parsed.ids } : {};
  if (clauses.length === 1 && parsed.op === 'and') {
    const only = clauses[0] as ResearchReportClause;
    const scope: ResearchReportScope = {};
    if (only.search !== undefined) scope.search = only.search;
    if (only.tag !== undefined) scope.tag = only.tag;
    if (only.since !== undefined) scope.since = only.since;
    if (only.until !== undefined) scope.until = only.until;
    if (parsed.ids.length > 0) scope.ids = parsed.ids;
    return scope;
  }
  const scope: ResearchReportScope = { op: parsed.op, clauses };
  if (parsed.ids.length > 0) scope.ids = parsed.ids;
  return scope;
}

function citedIds(markdown: string): number[] {
  const citations = markdown.split('## 引用')[1]?.split('## 未読穴')[0] ?? '';
  return [...citations.matchAll(/\]\(https:\/\/example\.com\/(\d+)\)/g)].map((m) => Number(m[1]));
}

describe('collection query SSOT parity', () => {
  it('history and report return the same rows/order for OR clauses with pinned UNION', async () => {
    const base = 1_760_000_000_000;
    const dataset = [
      row(1, 'alpha one', base + 1000),
      row(2, 'beta two', base + 2000),
      row(3, 'alpha beta three', base + 3000),
      row(4, 'zeta four', base + 4000),
      row(5, 'zeta five', base + 500, 'other'),
    ];
    const query = {
      version: 2,
      op: 'or',
      clauses: [
        { search: 'alpha', tag: null, date: null },
        { search: 'beta', tag: null, date: null },
      ],
      ids: [4],
    };

    const history = makeHistoryQuery(dataset);
    const historyOutcome = await resolveCollectionHistory(query, history.run as never, { sortDir: 'ASC' });
    expect(historyOutcome).toMatchObject({ data: { total: 4, warning: null } });
    const historyIds = 'data' in historyOutcome ? historyOutcome.data.rows.map((r) => r.id) : [];
    expect(historyIds).toEqual([1, 2, 3, 4]);

    const report = makeReport(dataset);
    const reportOutcome = await report.generator.generate({ scope: toReportScope(query) });
    expect(reportOutcome).toEqual({ success: true, recordCount: 4, deliveredTo: ['download'] });
    const markdown = report.downloadMarkdown.mock.calls[0]?.[0] as string;
    expect(citedIds(markdown)).toEqual([1, 2, 3, 4]);
    expect(citedIds(markdown)).toEqual(historyIds);
  });

  it('keeps an AND match at position REPORT_MAX_RECORDS+1 in both history and report', async () => {
    const base = 1_760_000_000_000;
    const boundaryId = REPORT_MAX_RECORDS + 1;
    const dataset = Array.from({ length: boundaryId }, (_, i) => {
      const id = i + 1;
      return row(id, id === boundaryId ? 'alpha beta' : 'alpha', base + id * 1000);
    });
    const query = {
      version: 2,
      op: 'and',
      clauses: [
        { search: 'alpha', tag: null, date: null },
        { search: 'beta', tag: null, date: null },
      ],
      ids: [],
    };

    const history = makeHistoryQuery(dataset);
    const historyOutcome = await resolveCollectionHistory(query, history.run as never, { sortDir: 'ASC' });
    expect(historyOutcome).toMatchObject({ data: { total: 1 } });
    if ('data' in historyOutcome) {
      expect(historyOutcome.data.rows.map((r) => r.id)).toEqual([boundaryId]);
    }
    expect(history.calls[0]).toMatchObject({ limit: AND_CLAUSE_WINDOW });

    const report = makeReport(dataset);
    const reportOutcome = await report.generator.generate({ scope: toReportScope(query) });
    expect(reportOutcome).toEqual({ success: true, recordCount: 1, deliveredTo: ['download'] });
    expect(report.query.mock.calls[0]?.[0]).toMatchObject({ limit: AND_CLAUSE_WINDOW });
    const markdown = report.downloadMarkdown.mock.calls[0]?.[0] as string;
    expect(citedIds(markdown)).toEqual([boundaryId]);
  });

  it('keeps deleted-pin contracts (missingCount vs excludedCount) in parity', async () => {
    const base = 1_760_000_000_000;
    const dataset = [row(1, 'alpha one', base + 1000), row(7, 'zeta seven', base + 7000)];
    const query = {
      version: 2,
      op: 'or',
      clauses: [{ search: 'alpha', tag: null, date: null }],
      ids: [1, 7, 999],
    };

    const history = makeHistoryQuery(dataset);
    const historyOutcome = await resolveCollectionHistory(query, history.run as never, { sortDir: 'ASC' });
    expect(historyOutcome).toMatchObject({
      data: {
        total: 2,
        warning: {
          fanoutCapped: false,
          totalClauses: 1,
          truncated: false,
          missingCount: 1,
          shownCount: 2,
          fullCount: 2,
        },
      },
    });
    if ('data' in historyOutcome) {
      expect(historyOutcome.data.rows.map((r) => r.id)).toEqual([1, 7]);
    }

    const report = makeReport(dataset);
    const reportOutcome = await report.generator.generate({ scope: toReportScope(query) });
    expect(reportOutcome).toEqual({ success: true, recordCount: 2, deliveredTo: ['download'] });
    const markdown = report.downloadMarkdown.mock.calls[0]?.[0] as string;
    expect(markdown).toContain('除外: 1');
    expect(citedIds(markdown)).toEqual([1, 7]);
  });

  it('keeps the pins-only contract (empty clause list unions pins alone) in parity', async () => {
    const base = 1_760_000_000_000;
    const dataset = [row(2, 'pinned two', base + 2000)];
    const query = { version: 2, op: 'or', clauses: [], ids: [2, 999] };

    const history = makeHistoryQuery(dataset);
    const historyOutcome = await resolveCollectionHistory(query, history.run as never, { sortDir: 'ASC' });
    expect(historyOutcome).toMatchObject({
      data: { total: 1, warning: { totalClauses: 0, missingCount: 1 } },
    });
    if ('data' in historyOutcome) {
      expect(historyOutcome.data.rows.map((r) => r.id)).toEqual([2]);
    }

    const report = makeReport(dataset);
    const reportOutcome = await report.generator.generate({ scope: toReportScope(query) });
    expect(reportOutcome).toEqual({ success: true, recordCount: 1, deliveredTo: ['download'] });
    const markdown = report.downloadMarkdown.mock.calls[0]?.[0] as string;
    expect(markdown).toContain('除外: 1');
    expect(citedIds(markdown)).toEqual([2]);
  });

  it('keeps the empty-union contract (history empty result vs report no_records)', async () => {
    const base = 1_760_000_000_000;
    const dataset = [row(1, 'alpha one', base + 1000)];
    const query = {
      version: 2,
      op: 'or',
      clauses: [{ search: 'nothing', tag: null, date: null }],
      ids: [],
    };

    const history = makeHistoryQuery(dataset);
    const historyOutcome = await resolveCollectionHistory(query, history.run as never, { sortDir: 'ASC' });
    expect(historyOutcome).toEqual({ data: { rows: [], total: 0, warning: null } });

    const report = makeReport(dataset);
    const reportOutcome = await report.generator.generate({ scope: toReportScope(query) });
    expect(reportOutcome).toEqual({ success: false, error: 'no_records' });
    expect(report.downloadMarkdown).not.toHaveBeenCalled();
  });

  it('applies the same date boundary to history, report and ask scope', async () => {
    const range = resolveClauseDayRange('2026-11-01');
    expect(range).toEqual(localDayRangeFromDateString('2026-11-01'));
    const { since, until } = range as { since: number; until: number };
    const dataset = [
      row(20, 'date before', since - 1),
      row(21, 'date start', since),
      row(22, 'date end', until),
      row(23, 'date after', until + 1),
    ];
    const query = {
      version: 2,
      op: 'or',
      clauses: [
        { search: '', tag: 'tools', date: '2026-11-01' },
        { search: 'never', tag: null, date: null },
      ],
      ids: [],
    };

    const history = makeHistoryQuery(dataset);
    const historyOutcome = await resolveCollectionHistory(query, history.run as never, { sortDir: 'ASC' });
    expect(historyOutcome).toMatchObject({ data: { total: 2 } });
    if ('data' in historyOutcome) {
      expect(historyOutcome.data.rows.map((r) => r.id)).toEqual([21, 22]);
    }
    expect(history.calls[0]).toMatchObject({ tagFilter: 'tools', since, until });

    const report = makeReport(dataset);
    const reportOutcome = await report.generator.generate({ scope: toReportScope(query) });
    expect(reportOutcome).toEqual({ success: true, recordCount: 2, deliveredTo: ['download'] });
    expect(report.query.mock.calls[0]?.[0]).toMatchObject({
      tag: 'tools',
      dateFrom: since,
      dateTo: until,
    });
    const markdown = report.downloadMarkdown.mock.calls[0]?.[0] as string;
    expect(citedIds(markdown)).toEqual([21, 22]);

    const askScope = normalizeCollectionScope(query);
    expect(matchesCollectionScope(dataset[1] as FakeRow, askScope)).toBe(true);
    expect(matchesCollectionScope(dataset[2] as FakeRow, askScope)).toBe(true);
    expect(matchesCollectionScope(dataset[0] as FakeRow, askScope)).toBe(false);
    expect(matchesCollectionScope(dataset[3] as FakeRow, askScope)).toBe(false);
  });

  it('preview count and history resolve the same clause mapping and count', async () => {
    const range = localDayRangeFromDateString('2026-11-01');
    const dataset = [
      row(21, 'alpha start', range.since),
      row(22, 'alpha end', range.until),
      row(23, 'alpha after', range.until + 1),
      row(24, 'alpha other tag', range.since, 'other'),
      row(25, 'zeta start', range.since),
    ];
    const query = {
      version: 2,
      op: 'and',
      clauses: [{ search: 'alpha', tag: 'tools', date: '2026-11-01' }],
      ids: [],
    };
    const parsed = parseCollectionQueryV2(query);
    const queries = resolveCollectionQueries(parsed);
    const previewQueries: ClauseStorageQuery[] = [];
    const preview = await previewClauseCounts(queries, parsed.op, {
      countForClause: async (clause) => {
        previewQueries.push(clause);
        const criteria: Criteria = {};
        if (clause.text !== undefined) criteria.text = clause.text;
        if (clause.tagFilter !== undefined) criteria.tag = clause.tagFilter;
        if (clause.dateFrom !== undefined) criteria.since = clause.dateFrom;
        if (clause.dateTo !== undefined) criteria.until = clause.dateTo;
        return filterDataset(dataset, criteria, 'DESC', dataset.length).length;
      },
    });

    const history = makeHistoryQuery(dataset);
    const historyOutcome = await resolveCollectionHistory(query, history.run as never, { sortDir: 'ASC' });
    expect(historyOutcome).toMatchObject({ data: { total: 2 } });
    if ('data' in historyOutcome) {
      expect(historyOutcome.data.rows.map((r) => r.id)).toEqual([21, 22]);
    }
    expect(preview).toEqual({ perRow: [2], total: 2 });
    expect(previewQueries[0]).toEqual({
      text: 'alpha',
      tagFilter: 'tools',
      dateFrom: range.since,
      dateTo: range.until,
    });
    expect(history.calls[0]).toMatchObject({
      search: 'alpha',
      tagFilter: 'tools',
      since: range.since,
      until: range.until,
    });
  });
});
