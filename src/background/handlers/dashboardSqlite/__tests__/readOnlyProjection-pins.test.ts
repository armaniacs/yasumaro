import { describe, it, expect } from 'vitest';
import { buildListParams, buildSearchParams } from '../readOnlyHandler.js';
import { QUERY_CAPS } from '../../../../utils/limits.js';
import type { DashboardSqliteRequest } from '../../../../messaging/dashboardSqliteProtocol.js';

/**
 * readOnlyProjection-pins.test.ts (PBI 2026-09-21-20)
 *
 * Pins the projection-only contract of the two read paths: limit passes
 * through RAW (undefined included) — cap/default policy is owned by the
 * offscreen planner seam (planQuery default 100 / planSearch default 50)
 * since the background pre-clamp was removed. The offscreen side pins its
 * own defaults in offscreen/__tests__/queryPlanner.test.ts.
 */
describe('readOnly projection pins — projection-only (post PBI 2026-09-21-20)', () => {
  type ListPayload = Extract<DashboardSqliteRequest, { subtype: 'query' }>;
  type SearchPayload = Extract<DashboardSqliteRequest, { subtype: 'search' }>;

  describe('plain path — buildListParams', () => {
    it('documents the planner-owned caps this projection no longer enforces', () => {
      // The planner seam (applyReadPolicy + buildQuerySpec) clamps with these.
      expect(QUERY_CAPS.plain).toBe(10000);
      expect(QUERY_CAPS.fts).toBe(100000);
    });

    it('passes absent order/paging params through raw (planner applies its defaults)', () => {
      const params = buildListParams({ subtype: 'query' } as ListPayload);
      expect(params.limit).toBeUndefined();
      expect(params.offset).toBeUndefined();
      // PBI 2026-10-10-08: absent orderBy/orderDir are omitted (pickDefined) —
      // `created_at` / `DESC` must not be baked into the wire payload; the
      // planner (buildOrderByClause / resolveOrderDir) owns both defaults.
      expect('orderBy' in params).toBe(false);
      expect('orderDir' in params).toBe(false);
    });

    it('passes explicit order values through (planner resolves them unchanged)', () => {
      const params = buildListParams({
        subtype: 'query',
        offset: 5,
        orderBy: 'created_at',
        orderDir: 'ASC',
      } as ListPayload);
      expect(params.offset).toBe(5);
      expect(params.orderBy).toBe('created_at');
      expect(params.orderDir).toBe('ASC');
    });

    it('passes an out-of-whitelist orderDir through raw (planner resolveOrderDir rejects, unchanged)', () => {
      const params = buildListParams({
        subtype: 'query',
        orderDir: 'BOGUS',
      } as unknown as ListPayload);
      expect(params.orderDir).toBe('BOGUS');
    });

    it('passes raw limits through untouched (over-cap included — planner clamps)', () => {
      expect(buildListParams({ subtype: 'query', limit: 999999 } as ListPayload).limit).toBe(999999);
    });

    it('passes garbage limits through untouched (planner clampLimit falls back)', () => {
      for (const bad of [0, -5, NaN, 0.5, Infinity]) {
        expect(buildListParams({ subtype: 'query', limit: bad } as ListPayload).limit).toBe(bad);
      }
    });

    it('passes in-cap limits through untouched', () => {
      expect(buildListParams({ subtype: 'query', limit: 5000 } as ListPayload).limit).toBe(5000);
    });

    it('forwards the ids filter to the records query (PBI 2026-11-02-07 pin resolution)', () => {
      const params = buildListParams({
        subtype: 'query',
        ids: [1, 2, 999],
      } as ListPayload);
      expect(params.ids).toEqual([1, 2, 999]);
    });

    it('omits absent ids so the planner sees a plain listing', () => {
      expect('ids' in buildListParams({ subtype: 'query' } as ListPayload)).toBe(false);
    });

    it('projects the alias fields (domain/isStarred/since/until/tagFilter)', () => {
      const params = buildListParams({
        subtype: 'query',
        limit: 10,
        offset: 3,
        domain: 'example.com',
        isStarred: true,
        since: 1000,
        until: 2000,
        tagFilter: 'news',
      } as ListPayload);
      expect(params).toMatchObject({
        limit: 10,
        offset: 3,
        domain: 'example.com',
        isStarred: true,
        since: 1000,
        until: 2000,
        tagFilter: 'news',
      });
    });
  });

  describe('fts path — buildSearchParams', () => {
    it('maps query to text and passes an absent limit through as undefined', () => {
      const { text, limit, offset, options } = buildSearchParams({
        subtype: 'search',
        query: 'hello',
      } as SearchPayload);
      expect(text).toBe('hello');
      expect(limit).toBeUndefined();
      expect(offset).toBe(0);
      expect(options).toEqual({});
    });

    it('passes raw limits through untouched (over-cap included — planner clamps)', () => {
      const { limit } = buildSearchParams({
        subtype: 'search',
        query: 'hello',
        limit: 1e9,
      } as SearchPayload);
      expect(limit).toBe(1e9);
    });

    it('passes garbage limits through untouched (planner clampLimit falls back)', () => {
      for (const bad of [0, -5, NaN, 0.5, Infinity]) {
        const { limit } = buildSearchParams({
          subtype: 'search',
          query: 'q',
          limit: bad,
        } as SearchPayload);
        expect(limit).toBe(bad);
      }
    });

    it('passes in-cap limits and order options through', () => {
      const { limit, offset, options } = buildSearchParams({
        subtype: 'search',
        query: 'q',
        limit: 20,
        offset: 4,
        orderBy: 'rank',
        orderDir: 'ASC',
      } as SearchPayload);
      expect(limit).toBe(20);
      expect(offset).toBe(4);
      expect(options).toEqual({ orderBy: 'rank', orderDir: 'ASC' });
    });

    it('extracts tagFilter/since/until scope into options (PBI 2026-11-02-01)', () => {
      const { text, options } = buildSearchParams({
        subtype: 'search',
        query: 'AI',
        tagFilter: 'tools',
        since: 1000,
        until: 2000,
      } as SearchPayload);
      expect(text).toBe('AI');
      expect(options).toEqual({ tagFilter: 'tools', since: 1000, until: 2000 });
    });

    it('omits absent scope keys from options (field-free without scope)', () => {
      const { options } = buildSearchParams({
        subtype: 'search',
        query: 'hello',
      } as SearchPayload);
      expect('tagFilter' in options).toBe(false);
      expect('since' in options).toBe(false);
      expect('until' in options).toBe(false);
    });

    it('extracts partial scope (tagFilter only) without inventing date keys', () => {
      const { options } = buildSearchParams({
        subtype: 'search',
        query: 'q',
        tagFilter: 'news',
      } as SearchPayload);
      expect(options).toEqual({ tagFilter: 'news' });
      expect('since' in options).toBe(false);
      expect('until' in options).toBe(false);
    });
  });
});
