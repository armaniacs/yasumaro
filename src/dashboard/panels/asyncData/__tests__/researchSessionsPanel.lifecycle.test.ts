// @vitest-environment wasm-quickjs-dom
/**
 * researchSessionsPanel lifecycle tests: the default 7-day fetch, session
 * rendering, and the deliberate split between the two re-render paths — a
 * period change refetches, a gap change re-groups the rows already in hand.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockQueryLogs = vi.fn();
const mockGetSqliteStatus = vi.fn();
const mockGetNavTrailConsent = vi.fn();
const mockDeleteLog = vi.fn();
const mockRemoveSavedUrl = vi.fn();

// navTrailConsent lives under src/utils, so the specifier needs one more
// level than the src/dashboard/* mocks above.
vi.mock('../../../../utils/storage/navTrailConsent.js', () => ({
  getNavTrailConsent: (...args: unknown[]) => mockGetNavTrailConsent(...args),
  isNavTrailActive: (c: { enabled: boolean; consentedAt: number | null }) =>
    c.enabled && c.consentedAt !== null,
}));

vi.mock('../../../dashboardSqliteService.js', () => ({
  queryLogs: (...args: unknown[]) => mockQueryLogs(...args),
  getSqliteStatus: (...args: unknown[]) => mockGetSqliteStatus(...args),
  isServiceError: (result: object) => 'error' in result,
  deleteLog: (...args: unknown[]) => mockDeleteLog(...args),
}));

vi.mock('../../../../utils/storageUrls.js', () => ({
  removeSavedUrl: (...args: unknown[]) => mockRemoveSavedUrl(...args),
}));

vi.mock('../../../utils/retry.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/retry.js')>();
  return {
    retryWithExponentialBackoff: (fn: () => Promise<unknown>, options: Record<string, unknown> = {}) =>
      actual.retryWithExponentialBackoff(fn as never, { ...options, baseDelayMs: 0, maxDelayMs: 0 }),
  };
});

import { createResearchSessionsPanel } from '../researchSessionsPanel.js';
import {
  clearHistoryHandoffForTests,
  consumePendingHistoryHandoff,
} from '../historyHandoff.js';

const MINUTE_MS = 60_000;

function mountPanel() {
  const container = document.createElement('div');
  container.innerHTML = `
    <div id="researchSessionsFilter"></div>
    <label for="researchSessionsGap">Session gap</label>
    <select id="researchSessionsGap"></select>
    <div id="researchSessionsEmptyState" hidden></div>
    <div id="researchSessionsRowCap" class="data-table-notice is-warning" hidden></div>
    <p id="researchSessionsSummary" aria-live="polite"></p>
    <div id="researchSessionsTruncated" class="data-table-notice is-warning" hidden></div>
    <div id="researchSessionsBulkBar" class="rsess-bulk-bar" hidden>
      <span id="researchSessionsSelectionCount" aria-live="polite"></span>
      <button type="button" id="researchSessionsDeleteSelected" class="secondary-btn" data-i18n="researchSessions_deleteSelected">Delete selected</button>
      <span id="researchSessionsDeleteConfirm" hidden>
        <span data-i18n="researchSessions_deleteConfirm">Really delete?</span>
        <button type="button" id="researchSessionsDeleteConfirmYes" class="secondary-btn" data-i18n="researchSessions_deleteConfirmYes">Delete</button>
        <button type="button" id="researchSessionsDeleteConfirmNo" class="secondary-btn" data-i18n="researchSessions_deleteConfirmNo">Cancel</button>
      </span>
    </div>
    <div id="researchSessionsHandoffReason" class="data-table-notice" role="status"></div>
    <ol id="researchSessionsList" class="research-sessions-list"></ol>
    <p id="researchSessionsSearchToGoalOff" hidden></p>
    <table id="researchSessionsSearchToGoalTable" hidden>
      <tbody id="researchSessionsSearchToGoalBody"></tbody>
    </table>
  `;
  document.body.appendChild(container);
  const panel = createResearchSessionsPanel();
  panel.mount(container);
  return { panel, container };
}

/** Rows at 0/10/20 minutes form one 30-minute session; +200 starts a single. */
function sampleRows() {
  const base = Date.now() - 60 * MINUTE_MS;
  return [
    { id: 1, url: 'https://a.dev/1', title: 'A1', domain: 'a.dev', tags: '#x', is_starred: 1, created_at: base },
    { id: 2, url: 'https://a.dev/2', title: 'A2', domain: 'a.dev', tags: '#x', is_starred: null, created_at: base + 10 * MINUTE_MS },
    { id: 3, url: 'https://a.dev/3', title: 'A3', domain: 'a.dev', tags: null, is_starred: null, created_at: base + 20 * MINUTE_MS },
    { id: 4, url: 'https://b.dev/1', title: 'B1', domain: 'b.dev', tags: null, is_starred: null, created_at: base + 200 * MINUTE_MS },
  ];
}

async function flush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('researchSessionsPanel — PanelLifecycle', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    mockQueryLogs.mockReset();
    mockGetSqliteStatus.mockReset();
    mockGetSqliteStatus.mockResolvedValue({ initialized: true });
    mockGetNavTrailConsent.mockReset();
    mockGetNavTrailConsent.mockResolvedValue({ enabled: false, consentedAt: null });
    mockQueryLogs.mockResolvedValue({ data: { rows: sampleRows(), total: 4 } });
    mockDeleteLog.mockReset();
    mockDeleteLog.mockResolvedValue({ data: undefined });
    mockRemoveSavedUrl.mockReset();
    mockRemoveSavedUrl.mockResolvedValue(undefined);
  });

  it('exposes the expected id and category', () => {
    const panel = createResearchSessionsPanel();
    expect(panel.id).toBe('panel-research-sessions');
    expect(panel.category).toBe('async-data');
  });

  it('does not throw when load runs before mount', async () => {
    const panel = createResearchSessionsPanel();
    await expect(panel.load!()).resolves.toBeUndefined();
  });

  it('requests the default 7-day window with the page limit', async () => {
    const before = Date.now();
    const { panel } = mountPanel();

    await panel.load!();
    await flush();

    expect(mockQueryLogs).toHaveBeenCalledTimes(1);
    const args = mockQueryLogs.mock.calls[0]![0] as Record<string, number>;
    expect(args.limit).toBe(10000);
    // since lands on the 7-day preset window. The filter reads its own clock,
    // so allow a small drift from the `before` captured here.
    const weekAgo = before - 7 * 86_400_000;
    expect(args.since).toBeGreaterThanOrEqual(weekAgo - 1000);
    expect(args.since).toBeLessThanOrEqual(weekAgo + 1000);
  });

  it('renders one collapsible session and a summary', async () => {
    const { panel } = mountPanel();

    await panel.load!();
    await flush();

    const details = document.querySelectorAll('#researchSessionsList details');
    expect(details).toHaveLength(1);
    const summary = document.querySelector('#researchSessionsList summary')!;
    // Start time, page count, minutes and the tag theme.
    expect(summary.textContent).toContain('3 pages');
    expect(summary.textContent).toContain('20 min');
    expect(summary.textContent).toContain('x');
    expect(document.querySelector('#researchSessionsSummary')!.textContent).toContain('1 sessions');
  });

  it('re-groups without refetching when the gap changes', async () => {
    const { panel } = mountPanel();

    await panel.load!();
    await flush();
    expect(document.querySelectorAll('#researchSessionsList details')).toHaveLength(1);

    const select = document.querySelector('#researchSessionsGap') as HTMLSelectElement;
    expect(select.value).toBe('30');
    expect(Array.from(select.options).map((o) => o.value)).toEqual(['5', '15', '30', '60']);

    select.value = '5';
    select.dispatchEvent(new Event('change'));

    // Same query count — the gap only re-cuts the rows already in hand.
    expect(mockQueryLogs).toHaveBeenCalledTimes(1);
    // At a 5-minute gap nothing groups, so the list empties.
    expect(document.querySelectorAll('#researchSessionsList details')).toHaveLength(0);
  });

  it('refetches when the period preset changes', async () => {
    const { panel } = mountPanel();

    await panel.load!();
    await flush();
    expect(mockQueryLogs).toHaveBeenCalledTimes(1);

    const preset = document.querySelector<HTMLButtonElement>('button[data-preset="last30"]');
    expect(preset).not.toBeNull();
    preset!.click();
    await flush();

    expect(mockQueryLogs).toHaveBeenCalledTimes(2);
  });

  it('shows the empty state for zero rows', async () => {
    mockQueryLogs.mockResolvedValue({ data: { rows: [], total: 0 } });
    const { panel } = mountPanel();

    await panel.load!();
    await flush();

    const empty = document.querySelector('#researchSessionsEmptyState') as HTMLElement;
    expect(empty.hidden).toBe(false);
    expect(document.querySelectorAll('#researchSessionsList details')).toHaveLength(0);
  });

  it('shows an error when sqlite is unavailable', async () => {
    mockGetSqliteStatus.mockResolvedValue({ initialized: false });
    const { panel } = mountPanel();

    await panel.load!();
    await flush();

    const empty = document.querySelector('#researchSessionsEmptyState') as HTMLElement;
    expect(empty.hidden).toBe(false);
    // Must not read as "no records".
    expect(empty.getAttribute('data-i18n')).toBe('researchSessionsError');
  });

  describe('navigation path and search-to-goal (PBI 04)', () => {
    const base = Date.now() - 90 * MINUTE_MS;

    /** One 30-minute session: search engine -> a -> b, b ending on tag #t. */
    function trailSession() {
      return [
        {
          id: 10, url: 'https://www.google.com/search?q=wasm', title: 'search', domain: 'www.google.com',
          tags: null, is_starred: null, created_at: base, search_query: 'wasm',
        },
        {
          id: 11, url: 'https://a.dev/x', title: 'A', domain: 'a.dev', tags: null, is_starred: null,
          created_at: base + 10 * MINUTE_MS, nav_source_url: 'https://www.google.com/search?q=wasm',
        },
        {
          id: 12, url: 'https://b.dev/y', title: 'B', domain: 'b.dev', tags: '#t', is_starred: null,
          created_at: base + 20 * MINUTE_MS, nav_source_url: 'https://a.dev/x',
        },
      ];
    }

    /** The same burst repeated 3h later, so it groups as a second session. */
    function twoIdenticalSearchSessions() {
      const shift = 3 * 60 * MINUTE_MS;
      const second = trailSession().map((r, i) => ({
        ...r,
        id: r.id + 100 + i,
        created_at: r.created_at + shift,
      }));
      return [...trailSession(), ...second];
    }

    it('renders a nested tree when the trail is available', async () => {
      mockGetNavTrailConsent.mockResolvedValue({ enabled: true, consentedAt: 1 });
      mockQueryLogs.mockResolvedValue({ data: { rows: trailSession(), total: 3 } });
      const { panel } = mountPanel();

      await panel.load!();
      await flush();

      // One <ul> per level: search page -> a.dev -> b.dev.
      const trees = document.querySelectorAll('#researchSessionsList .research-sessions-tree');
      expect(trees).toHaveLength(3);
      const roots = trees[0]!.querySelectorAll(':scope > li');
      expect(roots).toHaveLength(1);
      expect(roots[0]!.textContent).toContain('search');
      const level2 = trees[1]!.querySelectorAll(':scope > li');
      expect(level2[0]?.textContent).toContain('A');
      const level3 = trees[2]!.querySelectorAll(':scope > li');
      expect(level3[0]?.textContent).toContain('B');
      // The flat list must not also be rendered.
      expect(document.querySelectorAll('.research-sessions-records')).toHaveLength(0);
    });

    it('shows the leading search term once, above the tree', async () => {
      mockGetNavTrailConsent.mockResolvedValue({ enabled: true, consentedAt: 1 });
      mockQueryLogs.mockResolvedValue({ data: { rows: trailSession(), total: 3 } });
      const { panel } = mountPanel();

      await panel.load!();
      await flush();

      expect(document.querySelectorAll('.research-sessions-query-root')).toHaveLength(1);
      // The first record's inline "Search:" is suppressed to avoid a duplicate.
      expect(document.querySelectorAll('.research-sessions-query')).toHaveLength(0);
    });

    it('falls back to the flat list when the trail is off', async () => {
      mockGetNavTrailConsent.mockResolvedValue({ enabled: false, consentedAt: null });
      mockQueryLogs.mockResolvedValue({ data: { rows: sampleRows(), total: 4 } });
      const { panel } = mountPanel();

      await panel.load!();
      await flush();

      expect(document.querySelectorAll('.research-sessions-tree')).toHaveLength(0);
      expect(document.querySelectorAll('.research-sessions-records')).toHaveLength(1);
    });

    it('hides the metric table and shows the hint while the trail is off', async () => {
      mockGetNavTrailConsent.mockResolvedValue({ enabled: false, consentedAt: null });
      const { panel } = mountPanel();

      await panel.load!();
      await flush();

      const table = document.querySelector('#researchSessionsSearchToGoalTable') as HTMLElement;
      const off = document.querySelector('#researchSessionsSearchToGoalOff') as HTMLElement;
      expect(table.hidden).toBe(true);
      expect(off.hidden).toBe(false);
    });

    it('renders a metric row per tag once the trail is on', async () => {
      mockGetNavTrailConsent.mockResolvedValue({ enabled: true, consentedAt: 1 });
      mockQueryLogs.mockResolvedValue({ data: { rows: twoIdenticalSearchSessions(), total: 6 } });
      const { panel } = mountPanel();

      await panel.load!();
      await flush();

      const table = document.querySelector('#researchSessionsSearchToGoalTable') as HTMLElement;
      expect(table.hidden).toBe(false);
      const rows = document.querySelectorAll('#researchSessionsSearchToGoalBody tr');
      expect(rows).toHaveLength(1);
      // Tag, 2 sessions, 3.0 avg pages, 20 avg minutes.
      expect(rows[0]!.textContent).toContain('t');
      expect(rows[0]!.querySelectorAll('td')[0]?.textContent).toBe('2');
      expect(rows[0]!.querySelectorAll('td')[1]?.textContent).toBe('3.0');
    });

    it('labels an untagged resolution page instead of leaving the cell blank', async () => {
      mockGetNavTrailConsent.mockResolvedValue({ enabled: true, consentedAt: 1 });
      const untagged = twoIdenticalSearchSessions().map((r) => ({ ...r, tags: null }));
      mockQueryLogs.mockResolvedValue({ data: { rows: untagged, total: 6 } });
      const { panel } = mountPanel();

      await panel.load!();
      await flush();

      const head = document.querySelector('#researchSessionsSearchToGoalBody th');
      expect(head?.textContent).toBe('(untagged)');
    });

    it('shows the empty row when nothing started from a search', async () => {
      mockGetNavTrailConsent.mockResolvedValue({ enabled: true, consentedAt: 1 });
      const { panel } = mountPanel();

      await panel.load!();
      await flush();

      const cells = document.querySelectorAll('#researchSessionsSearchToGoalBody td');
      expect(cells).toHaveLength(1);
      expect(cells[0]!.getAttribute('colspan')).toBe('4');
    });

    it('still renders sessions when the consent read fails', async () => {
      mockGetNavTrailConsent.mockRejectedValue(new Error('storage down'));
      const { panel } = mountPanel();

      await panel.load!();
      await flush();

      expect(document.querySelectorAll('#researchSessionsList details').length).toBeGreaterThan(0);
      const table = document.querySelector('#researchSessionsSearchToGoalTable') as HTMLElement;
      expect(table.hidden).toBe(true);
    });
  });

  it('is safe to destroy twice', async () => {
    const { panel } = mountPanel();

    await panel.load!();
    await flush();

    expect(() => {
      panel.destroy!();
      panel.destroy!();
    }).not.toThrow();
  });

  describe('selection checkboxes (PBI-02 Task 2)', () => {
    const base = Date.now() - 300 * MINUTE_MS;

    /** Two sessions: an older flat pair, and a newer 3-page nav chain. */
    function checkboxRows() {
      return [
        { id: 1, url: 'https://a.dev/1', title: 'A1', domain: 'a.dev', tags: null, is_starred: null, created_at: base },
        { id: 2, url: 'https://a.dev/2', title: 'A2', domain: 'a.dev', tags: null, is_starred: null, created_at: base + 10 * MINUTE_MS },
        { id: 3, url: 'https://s.dev/start', title: 'Start', domain: 's.dev', tags: null, is_starred: null, created_at: base + 200 * MINUTE_MS },
        {
          id: 4, url: 'https://s.dev/mid', title: 'Mid', domain: 's.dev', tags: null, is_starred: null,
          created_at: base + 210 * MINUTE_MS, nav_source_url: 'https://s.dev/start',
        },
        {
          id: 5, url: 'https://s.dev/leaf', title: 'Leaf', domain: 's.dev', tags: null, is_starred: null,
          created_at: base + 220 * MINUTE_MS, nav_source_url: 'https://s.dev/mid',
        },
      ];
    }

    it('renders a session checkbox, page checkboxes, and subtree checkboxes', async () => {
      mockQueryLogs.mockResolvedValue({ data: { rows: checkboxRows(), total: 5 } });
      const { panel } = mountPanel();

      await panel.load?.();
      await flush();

      // One per session.
      expect(document.querySelectorAll('.rsess-select-session')).toHaveLength(2);
      // One per page: 2 flat rows + 3 tree nodes (populateRecord is shared).
      expect(document.querySelectorAll('.rsess-select-page')).toHaveLength(5);
      // One per intermediate tree node: Start and Mid have children, Leaf does not.
      expect(document.querySelectorAll('.rsess-select-subtree')).toHaveLength(2);
    });

    it('labels every checkbox for assistive technology', async () => {
      mockQueryLogs.mockResolvedValue({ data: { rows: checkboxRows(), total: 5 } });
      const { panel } = mountPanel();

      await panel.load?.();
      await flush();

      const all = document.querySelectorAll(
        '.rsess-select-session, .rsess-select-page, .rsess-select-subtree',
      );
      expect(all.length).toBeGreaterThan(0);
      for (const box of all) {
        expect(box.getAttribute('aria-label')).toBeTruthy();
      }
    });

    it('toggling a checkbox does not throw (hooks wired, state lands in Task 3)', async () => {
      mockQueryLogs.mockResolvedValue({ data: { rows: checkboxRows(), total: 5 } });
      const { panel } = mountPanel();

      await panel.load?.();
      await flush();

      const sessionBox = document.querySelector('.rsess-select-session') as HTMLInputElement;
      sessionBox.checked = true;
      expect(() => sessionBox.dispatchEvent(new Event('change'))).not.toThrow();
    });
  });

  describe('bulk delete (PBI-02 Task 3)', () => {
    const base = Date.now() - 90 * MINUTE_MS;

    /** One 3-page nav chain: search (10) -> a (11) -> b (12). */
    function chainRows() {
      return [
        {
          id: 10, url: 'https://www.google.com/search?q=wasm', title: 'search', domain: 'www.google.com',
          tags: null, is_starred: null, created_at: base, search_query: 'wasm',
        },
        {
          id: 11, url: 'https://a.dev/x', title: 'A', domain: 'a.dev', tags: null, is_starred: null,
          created_at: base + 10 * MINUTE_MS, nav_source_url: 'https://www.google.com/search?q=wasm',
        },
        {
          id: 12, url: 'https://b.dev/y', title: 'B', domain: 'b.dev', tags: null, is_starred: null,
          created_at: base + 20 * MINUTE_MS, nav_source_url: 'https://a.dev/x',
        },
      ];
    }

    function selectionCount(): string {
      return document.querySelector('#researchSessionsSelectionCount')!.textContent ?? '';
    }

    function deleteButton(): HTMLButtonElement {
      return document.querySelector('#researchSessionsDeleteSelected') as HTMLButtonElement;
    }

    it('page and subtree checkbox changes flow recordIds into the selection', async () => {
      mockGetNavTrailConsent.mockResolvedValue({ enabled: true, consentedAt: 1 });
      mockQueryLogs.mockResolvedValue({ data: { rows: chainRows(), total: 3 } });
      const { panel } = mountPanel();

      await panel.load?.();
      await flush();

      // One leaf page: its dataset.recordId must land in the selection.
      const leaf = document.querySelector<HTMLInputElement>(
        '.rsess-select-page[data-record-id="12"]',
      )!;
      expect(leaf.dataset.recordId).toBe('12');
      leaf.checked = true;
      leaf.dispatchEvent(new Event('change', { bubbles: true }));
      expect(selectionCount()).toContain('1 selected');

      // The root subtree covers all three pages; the union with {12} is 3.
      const subtree = document.querySelector<HTMLInputElement>(
        '.rsess-select-subtree[data-record-id="10"]',
      )!;
      expect(subtree.dataset.recordId).toBe('10');
      subtree.checked = true;
      subtree.dispatchEvent(new Event('change', { bubbles: true }));
      expect(selectionCount()).toContain('3 selected');

      // Unchecking the leaf drops just that id.
      leaf.checked = false;
      leaf.dispatchEvent(new Event('change', { bubbles: true }));
      expect(selectionCount()).toContain('2 selected');

      // The session checkbox re-selects everything below it.
      const sessionBox = document.querySelector('.rsess-select-session') as HTMLInputElement;
      sessionBox.checked = true;
      sessionBox.dispatchEvent(new Event('change', { bubbles: true }));
      expect(selectionCount()).toContain('3 selected');

      // Unchecking the session clears the whole selection and disables delete.
      sessionBox.checked = false;
      sessionBox.dispatchEvent(new Event('change', { bubbles: true }));
      expect(selectionCount()).toContain('0 selected');
      expect(deleteButton().disabled).toBe(true);
    });

    it('session checkbox clicks do not toggle the details disclosure', async () => {
      const { panel } = mountPanel();

      await panel.load?.();
      await flush();

      const box = document.querySelector<HTMLInputElement>('.rsess-select-session')!;
      const details = box.closest('details')!;
      let parentClicks = 0;
      details.addEventListener('click', () => { parentClicks += 1; });

      box.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

      // stopPropagation keeps the click off <summary>/<details>, so the
      // disclosure never toggles. No preventDefault: that would break the
      // checkbox's own default check action.
      expect(parentClicks).toBe(0);
      expect(details.open).toBe(false);
    });

    it('delete flow: select -> confirm -> entries removed and list refetched', async () => {
      const { panel } = mountPanel();

      await panel.load?.();
      await flush();
      expect(mockQueryLogs).toHaveBeenCalledTimes(1);

      const page = document.querySelector<HTMLInputElement>(
        '.rsess-select-page[data-record-id="1"]',
      )!;
      page.checked = true;
      page.dispatchEvent(new Event('change', { bubbles: true }));
      expect(selectionCount()).toContain('1 selected');
      expect(deleteButton().disabled).toBe(false);

      // Step 1: inline confirm appears with the selection detail.
      deleteButton().click();
      const confirm = document.querySelector('#researchSessionsDeleteConfirm') as HTMLElement;
      expect(confirm.hidden).toBe(false);
      expect(confirm.textContent).toContain('1 pages');

      // Step 2: confirm executes the existing delete path and refetches.
      (document.querySelector('#researchSessionsDeleteConfirmYes') as HTMLButtonElement).click();
      await vi.waitFor(() => expect(mockDeleteLog).toHaveBeenCalledWith(1));
      expect(mockRemoveSavedUrl).toHaveBeenCalledWith('https://a.dev/1');
      await vi.waitFor(() => expect(mockQueryLogs).toHaveBeenCalledTimes(2));
      await flush();

      // The refetch re-renders, so the stale selection is gone.
      expect(selectionCount()).toContain('0 selected');
      expect(deleteButton().disabled).toBe(true);
    });

    it('cancel hides the inline confirm without deleting', async () => {
      const { panel } = mountPanel();

      await panel.load?.();
      await flush();

      const page = document.querySelector<HTMLInputElement>(
        '.rsess-select-page[data-record-id="1"]',
      )!;
      page.checked = true;
      page.dispatchEvent(new Event('change', { bubbles: true }));

      deleteButton().click();
      expect((document.querySelector('#researchSessionsDeleteConfirm') as HTMLElement).hidden).toBe(false);

      (document.querySelector('#researchSessionsDeleteConfirmNo') as HTMLButtonElement).click();
      expect((document.querySelector('#researchSessionsDeleteConfirm') as HTMLElement).hidden).toBe(true);
      expect(mockDeleteLog).not.toHaveBeenCalled();
      expect(selectionCount()).toContain('1 selected');
    });

    it('stops at the first delete failure and reports the partial run', async () => {      mockDeleteLog.mockResolvedValueOnce({ error: 'boom' });
      const { panel } = mountPanel();

      await panel.load?.();
      await flush();

      for (const id of ['1', '2']) {
        const page = document.querySelector<HTMLInputElement>(
          `.rsess-select-page[data-record-id="${id}"]`,
        )!;
        page.checked = true;
        page.dispatchEvent(new Event('change', { bubbles: true }));
      }
      expect(selectionCount()).toContain('2 selected');

      deleteButton().click();
      (document.querySelector('#researchSessionsDeleteConfirmYes') as HTMLButtonElement).click();
      await vi.waitFor(() => expect(mockDeleteLog).toHaveBeenCalledTimes(1));
      await vi.waitFor(() => expect(mockQueryLogs).toHaveBeenCalledTimes(2));
      await flush();

      // First-failure-stops like history: the second id is never attempted.
      expect(mockDeleteLog).toHaveBeenCalledTimes(1);
      expect(selectionCount()).toContain('Failed partway');
    });

    it('drops the selection when a refetch returns zero rows', async () => {
      const { panel } = mountPanel();

      await panel.load?.();
      await flush();

      const page = document.querySelector<HTMLInputElement>(
        '.rsess-select-page[data-record-id="1"]',
      )!;
      page.checked = true;
      page.dispatchEvent(new Event('change', { bubbles: true }));
      expect(selectionCount()).toContain('1 selected');

      // A period change to an empty window must not leave a live selection
      // pointing at rows that are no longer on screen.
      mockQueryLogs.mockResolvedValue({ data: { rows: [], total: 0 } });
      await panel.load?.();
      await flush();

      expect(selectionCount()).toContain('0 selected');
      expect(deleteButton().disabled).toBe(true);
    });
  });

  describe('navigation trail display (PBI 03)', () => {
    const base = Date.now() - 60 * MINUTE_MS;

    function trailRows(over: { nav_source_url?: string | null; search_query?: string | null }) {
      return [
        {
          id: 1, url: 'https://a.dev/1', title: 'A1', domain: 'a.dev', tags: null, is_starred: null,
          created_at: base, ...over,
        },
        {
          id: 2, url: 'https://a.dev/2', title: 'A2', domain: 'a.dev', tags: null, is_starred: null,
          created_at: base + 10 * MINUTE_MS,
        },
      ];
    }

    it('shows the search term and the referrer host', async () => {
      mockQueryLogs.mockResolvedValue({
        data: {
          rows: trailRows({ nav_source_url: 'https://www.google.com/search?q=x', search_query: 'wasm sqlite' }),
          total: 2,
        },
      });
      const { panel } = mountPanel();

      await panel.load!();
      await flush();

      const list = document.querySelector('#researchSessionsList')!;
      // This session carries a referrer, so it renders as a tree and the
      // leading term is hoisted to the query-root line (PBI 04).
      expect(list.querySelector('.research-sessions-query-root')?.textContent).toBe(
        'Search: wasm sqlite',
      );
      // Host only — the full referrer path stays in storage, not on screen.
      expect(list.querySelector('.research-sessions-source')?.textContent).toBe(
        'From: www.google.com',
      );
    });

    it('shows the search term inline when there is no trail', async () => {
      mockQueryLogs.mockResolvedValue({
        data: { rows: trailRows({ search_query: 'wasm sqlite' }), total: 2 },
      });
      const { panel } = mountPanel();

      await panel.load!();
      await flush();

      const list = document.querySelector('#researchSessionsList')!;
      expect(list.querySelector('.research-sessions-records')).not.toBeNull();
      expect(list.querySelector('.research-sessions-query')?.textContent).toBe(
        'Search: wasm sqlite',
      );
    });

    it('omits both spans when the feature was off', async () => {
      mockQueryLogs.mockResolvedValue({ data: { rows: trailRows({}), total: 2 } });
      const { panel } = mountPanel();

      await panel.load!();
      await flush();

      const list = document.querySelector('#researchSessionsList')!;
      expect(list.querySelector('.research-sessions-query')).toBeNull();
      expect(list.querySelector('.research-sessions-source')).toBeNull();
    });

    it('skips a referrer it cannot parse rather than printing it raw', async () => {
      mockQueryLogs.mockResolvedValue({
        data: { rows: trailRows({ nav_source_url: 'not a url' }), total: 2 },
      });
      const { panel } = mountPanel();

      await panel.load!();
      await flush();

      const list = document.querySelector('#researchSessionsList')!;
      expect(list.querySelector('.research-sessions-source')).toBeNull();
      expect(list.textContent).not.toContain('not a url');
    });
  });
});

describe('researchSessionsPanel — save to collection (PBI 2026-11-02-05)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    mockQueryLogs.mockReset();
    mockGetSqliteStatus.mockReset();
    mockGetSqliteStatus.mockResolvedValue({ initialized: true });
    mockGetNavTrailConsent.mockReset();
    mockGetNavTrailConsent.mockResolvedValue({ enabled: false, consentedAt: null });
    mockQueryLogs.mockResolvedValue({ data: { rows: sampleRows(), total: 4 } });
    mockDeleteLog.mockReset();
    mockDeleteLog.mockResolvedValue({ data: undefined });
    mockRemoveSavedUrl.mockReset();
    mockRemoveSavedUrl.mockResolvedValue(undefined);
    clearHistoryHandoffForTests();
  });

  it('renders one enabled save button per session with the i18n label', async () => {
    const { panel } = mountPanel();

    await panel.load?.();
    await flush();

    // sampleRows groups ids 1-3 into one session; id 4 stays a single page.
    const buttons = document.querySelectorAll<HTMLButtonElement>('.rsess-save-collection');
    expect(buttons).toHaveLength(1);
    const button = buttons[0]!;
    expect(button.disabled).toBe(false);
    expect(button.getAttribute('data-i18n')).toBe('researchSessions_saveToCollection');
    expect(button.textContent).not.toBe('');
  });

  it('hands the ids-first query to the collections draft bus with a count confirmation', async () => {
    const { panel } = mountPanel();

    await panel.load?.();
    await flush();

    document.querySelector<HTMLButtonElement>('.rsess-save-collection')!.click();

    const pending = consumePendingHistoryHandoff();
    expect(pending).not.toBeNull();
    expect(pending).toMatchObject({ ids: [1, 2, 3] });
    const reason = document.querySelector('#researchSessionsHandoffReason')!;
    expect(reason.textContent).toContain('3');
  });

  it('refuses an over-limit session on click with a reason and no handoff', async () => {
    const base = Date.now() - 60 * MINUTE_MS;
    const rows = Array.from({ length: 201 }, (_, i) => ({
      id: 100 + i,
      url: `https://c.dev/${i}`,
      title: `C${i}`,
      domain: 'c.dev',
      tags: '#x',
      created_at: base + i * MINUTE_MS,
    }));
    mockQueryLogs.mockResolvedValue({ data: { rows, total: rows.length } });
    const { panel } = mountPanel();

    await panel.load?.();
    await flush();

    document.querySelector<HTMLButtonElement>('.rsess-save-collection')!.click();

    expect(consumePendingHistoryHandoff()).toBeNull();
    const reason = document.querySelector('#researchSessionsHandoffReason')!;
    expect(reason.textContent).not.toBe('');
    expect(reason.textContent).toContain('201');
  });

  it('clears the previous handoff reason when the gap regroups the rows', async () => {
    const { panel } = mountPanel();

    await panel.load?.();
    await flush();

    document.querySelector<HTMLButtonElement>('.rsess-save-collection')!.click();
    expect(document.querySelector('#researchSessionsHandoffReason')!.textContent).not.toBe('');

    const gap = document.querySelector<HTMLSelectElement>('#researchSessionsGap')!;
    gap.value = '5';
    gap.dispatchEvent(new Event('change', { bubbles: true }));

    expect(document.querySelector('#researchSessionsHandoffReason')!.textContent).toBe('');
  });
});
