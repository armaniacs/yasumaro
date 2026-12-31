// @vitest-environment wasm-quickjs-dom
/**
 * savedCollectionsPanelBoundary.test.ts (PBI 2027-01-01-19)
 * Characterization pins for the View/Actions split:
 * - load renders the region (and the editor) once
 * - the panel save goes through a single repository call
 * - duplicate/delete and preview count keep their behavior
 * - savedCollectionsPanelView.ts has no repository/SQLite imports
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const counters = vi.hoisted(() => ({ renderCalls: 0, editorRenderCalls: 0 }));

vi.mock('../../../../utils/storage/savedCollectionsRepository.js', () => ({
  getSavedCollections: vi.fn().mockResolvedValue({}),
  duplicateSavedCollectionById: vi.fn().mockResolvedValue(undefined),
  removeSavedCollectionById: vi.fn().mockResolvedValue(undefined),
  upsertSavedCollectionById: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../../../utils/storage/autoTagRulesRepository.js', () => ({
  getAutoTagApplications: vi.fn().mockResolvedValue([]),
  getAutoTagRules: vi.fn().mockResolvedValue({}),
  pruneAutoTagApplications: vi.fn().mockResolvedValue(undefined),
  removeAutoTagRuleById: vi.fn().mockResolvedValue(undefined),
  upsertAutoTagRuleById: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../../utils/confirmDialog.js', () => ({
  showConfirmDialog: vi.fn().mockResolvedValue(true),
}));

vi.mock('../sqliteHistoryQuery.js', () => ({
  queryHistory: vi.fn().mockResolvedValue({ data: { rows: [], total: 5 } }),
  isServiceError: vi.fn(() => false),
}));

vi.mock('../savedCollectionsPanelView.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../savedCollectionsPanelView.js')>();
  return {
    ...actual,
    renderSavedCollectionsRegion: vi.fn((...args: Parameters<typeof actual.renderSavedCollectionsRegion>) => {
      counters.renderCalls += 1;
      return actual.renderSavedCollectionsRegion(...args);
    }),
  };
});

vi.mock('../collectionClauseEditorView.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../collectionClauseEditorView.js')>();
  return {
    ...actual,
    renderClauseEditorView: vi.fn((...args: Parameters<typeof actual.renderClauseEditorView>) => {
      counters.editorRenderCalls += 1;
      return actual.renderClauseEditorView(...args);
    }),
  };
});

import {
  duplicateSavedCollectionById,
  getSavedCollections,
  removeSavedCollectionById,
  upsertSavedCollectionById,
} from '../../../../utils/storage/savedCollectionsRepository.js';
import { getAutoTagRules } from '../../../../utils/storage/autoTagRulesRepository.js';
import { queryHistory } from '../sqliteHistoryQuery.js';
import {
  createSavedCollectionsPanel,
  SAVED_COLLECTIONS_EDITOR_REGION_ID,
  SAVED_COLLECTIONS_PANEL_REGION_ID,
} from '../savedCollectionsPanel.js';
import type { SavedCollection } from '../../../../utils/storage/savedCollections.js';

const mockedGetSaved = getSavedCollections as unknown as ReturnType<typeof vi.fn>;
const mockedUpsert = upsertSavedCollectionById as unknown as ReturnType<typeof vi.fn>;
const mockedDuplicate = duplicateSavedCollectionById as unknown as ReturnType<typeof vi.fn>;
const mockedRemove = removeSavedCollectionById as unknown as ReturnType<typeof vi.fn>;
const mockedGetRules = getAutoTagRules as unknown as ReturnType<typeof vi.fn>;
const mockedQueryHistory = queryHistory as unknown as ReturnType<typeof vi.fn>;

const COLLECTION: SavedCollection = {
  id: 'c1',
  name: 'Rust notes',
  query: { tag: 'rust' },
  createdAt: 1,
  updatedAt: 2,
};

function mountSection(): HTMLElement {
  const section = document.createElement('section');
  section.id = 'panel-saved-collections';
  section.innerHTML = `
    <h2 id="panel-saved-collections-title">Saved collections</h2>
    <p class="saved-collections-draft" role="status"></p>
    <div id="${SAVED_COLLECTIONS_EDITOR_REGION_ID}"></div>
    <div id="${SAVED_COLLECTIONS_PANEL_REGION_ID}"></div>`;
  document.body.appendChild(section);
  return section;
}

beforeEach(() => {
  vi.clearAllMocks();
  counters.renderCalls = 0;
  counters.editorRenderCalls = 0;
  mockedGetSaved.mockResolvedValue({});
  mockedGetRules.mockResolvedValue({});
  mockedQueryHistory.mockResolvedValue({ data: { rows: [], total: 5 } });
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('savedCollectionsPanel boundary — load/render', () => {
  it('renders the region and editor once when loading multiple collections', async () => {
    mockedGetSaved.mockResolvedValue({
      c1: COLLECTION,
      c2: { ...COLLECTION, id: 'c2', name: 'Wasm notes' },
    });
    const panel = createSavedCollectionsPanel();
    const section = mountSection();
    panel.mount(section);
    await panel.load?.();

    expect(section.querySelectorAll('.saved-collection-row')).toHaveLength(2);
    expect(counters.renderCalls).toBe(1);
    expect(counters.editorRenderCalls).toBe(1);
    expect(mockedGetSaved).toHaveBeenCalledTimes(1);
    panel.destroy?.();
  });

  it('renders once per reload after a mutation', async () => {
    mockedGetSaved.mockResolvedValue({ c1: COLLECTION });
    const panel = createSavedCollectionsPanel();
    const section = mountSection();
    panel.mount(section);
    await panel.load?.();
    expect(counters.renderCalls).toBe(1);

    section.querySelector<HTMLButtonElement>('[data-collection-action="duplicate"]')?.click();
    await vi.waitFor(() => {
      expect(mockedDuplicate).toHaveBeenCalledTimes(1);
      expect(counters.renderCalls).toBe(2);
    });
    expect(mockedDuplicate).toHaveBeenCalledWith('c1', expect.any(String), expect.any(String), expect.any(Number));
    panel.destroy?.();
  });
});

describe('savedCollectionsPanel boundary — single save path', () => {
  it('calls the repository save once when saving from the panel', async () => {
    const panel = createSavedCollectionsPanel();
    const section = mountSection();
    panel.mount(section);
    await panel.load?.();
    expect(counters.renderCalls).toBe(1);

    const search = section.querySelector<HTMLInputElement>('.clause-search')!;
    search.value = 'AI';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    section.querySelector<HTMLInputElement>('.saved-collection-name-input')!.value = 'First';
    section.querySelector<HTMLButtonElement>('[data-collection-action="save"]')?.click();

    await vi.waitFor(() => {
      expect(mockedUpsert).toHaveBeenCalledTimes(1);
    });
    expect(mockedUpsert).toHaveBeenCalledWith(expect.any(String), 'First', { search: 'AI' }, expect.any(Number));
    await vi.waitFor(() => {
      expect(counters.renderCalls).toBe(2);
    });
    expect(mockedUpsert).toHaveBeenCalledTimes(1);
    panel.destroy?.();
  });

  it('creates actions with getSaveQuery only (no duplicate onSave override)', async () => {
    const { createSavedCollectionsActions } = await import('../savedCollectionsPanelActions.js');
    const getQueryInput = vi.fn(() => ({ searchQuery: 'legacy', activeTagFilter: null, selectedDate: null }));
    const getSaveQuery = vi.fn(() => ({
      query: { version: 2, op: 'or', clauses: [{ search: 'AI', tag: null, date: null }], ids: [1, 2] },
    }));
    const afterSave = vi.fn();
    const reload = vi.fn().mockResolvedValue(undefined);
    const actions = createSavedCollectionsActions({
      getQueryInput,
      getSaveQuery,
      applyCollection: vi.fn(),
      getCollections: () => ({}),
      getRules: () => ({}),
      reload,
      afterSave,
    });

    const result = await actions.onSave('mine');

    expect(result).toEqual({ ok: true });
    expect(getSaveQuery).toHaveBeenCalledTimes(1);
    expect(getQueryInput).not.toHaveBeenCalled();
    expect(mockedUpsert).toHaveBeenCalledTimes(1);
    expect(mockedUpsert).toHaveBeenCalledWith(
      expect.any(String),
      'mine',
      expect.objectContaining({ version: 2, ids: [1, 2] }),
      expect.any(Number),
    );
    expect(afterSave).toHaveBeenCalledWith(expect.objectContaining({ ids: [1, 2] }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('savedCollectionsPanel boundary — preserved actions', () => {
  it('deletes through the repository and reloads once', async () => {
    mockedGetSaved.mockResolvedValue({ c1: COLLECTION });
    const panel = createSavedCollectionsPanel();
    const section = mountSection();
    panel.mount(section);
    await panel.load?.();

    section.querySelector<HTMLButtonElement>('[data-collection-action="delete"]')?.click();
    await vi.waitFor(() => {
      expect(mockedRemove).toHaveBeenCalledTimes(1);
      expect(counters.renderCalls).toBe(2);
    });
    expect(mockedRemove).toHaveBeenCalledWith('c1');
    panel.destroy?.();
  });

  it('counts preview rows through the SQLite query seam', async () => {
    const panel = createSavedCollectionsPanel();
    const section = mountSection();
    panel.mount(section);
    await panel.load?.();

    const search = section.querySelector<HTMLInputElement>('.clause-search')!;
    search.value = 'AI';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    section.querySelector<HTMLButtonElement>('[data-clause-action="refresh"]')?.click();

    await vi.waitFor(() => {
      expect(section.querySelector('.clause-preview-text')?.textContent).toBe('5');
    });
    expect(mockedQueryHistory).toHaveBeenCalledTimes(1);
    expect(mockedQueryHistory).toHaveBeenCalledWith({
      search: 'AI',
      limit: 1,
      offset: 0,
      tagInitiated: false,
    });
    expect(section.querySelector('.clause-count')?.textContent).toBe('5');
    panel.destroy?.();
  });
});

describe('savedCollectionsPanel boundary — dependency checks', () => {
  const here = dirname(fileURLToPath(import.meta.url));

  function readSibling(name: string): string {
    return readFileSync(join(here, '..', name), 'utf8');
  }

  it('keeps savedCollectionsPanelView.ts free of repository/SQLite imports', () => {
    const source = readSibling('savedCollectionsPanelView.ts');
    const imports = [...source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map((m) => m[1] ?? '');
    expect(imports.length).toBeGreaterThan(0);
    expect(
      imports.filter((spec) => /repository|sqlite|dashboardSqliteService|sqliteHistoryQuery|autoTagUndo|storage\//i.test(spec)),
    ).toEqual([]);
    expect(source).not.toContain('createSavedCollectionsActions');
    expect(source).not.toContain('loadSavedCollectionsRegion');
    expect(source).not.toMatch(/const\s+CONDITION_LABELS\b/);
  });

  it('imports formatTimestamp directly from pendingRowRenderer and shares condition labels', () => {
    const viewSource = readSibling('savedCollectionsPanelView.ts');
    expect(viewSource).toContain("from '../../../utils/pendingRowRenderer.js'");
    expect(viewSource).not.toContain('sqliteHistoryPanelView');
    expect(viewSource).toContain('getConditionLabels');
    expect(viewSource).toContain('describeCollectionQueryV2');

    const panelSource = readSibling('savedCollectionsPanel.ts');
    expect(panelSource).toContain('getConditionLabels');
    expect(panelSource).not.toMatch(/const\s+CONDITION_LABELS\b/);
    expect(panelSource).not.toContain('upsertSavedCollectionById');
  });

  it('uses the shared collection query resolver for preview counts (PBI 2027-01-01-20)', () => {
    const panelSource = readSibling('savedCollectionsPanel.ts');
    expect(panelSource).toContain('resolveCollectionQueries');
    expect(panelSource).not.toContain('localDayRangeFromDateString');
  });
});
