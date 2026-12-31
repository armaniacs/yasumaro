/**
 * savedCollectionsPanelActions.ts
 *
 * Data/action boundary for the saved-collections panel (PBI 2027-01-01-19).
 * Owns every repository/SQLite operation the panel needs — save, recall,
 * delete, rename, duplicate, auto-tag rule CRUD/undo, preview count and load —
 * so savedCollectionsPanelView.ts stays markup + event wiring only.
 */

import { tOrKey as t } from '../../../utils/i18n.js';
import { errorMessage } from '../../../utils/errorUtils.js';
import { showConfirmDialog } from '../../utils/confirmDialog.js';
import {
  hasCollectionCondition,
  newCollectionId,
  serializeCollectionQuery,
  type CollectionQueryInput,
} from './savedCollectionQuery.js';
import {
  duplicateSavedCollectionById,
  getSavedCollections,
  removeSavedCollectionById,
  upsertSavedCollectionById,
} from '../../../utils/storage/savedCollectionsRepository.js';
import type { SavedCollection } from '../../../utils/storage/savedCollections.js';
import {
  getAutoTagApplications,
  getAutoTagRules,
  pruneAutoTagApplications,
  removeAutoTagRuleById,
  upsertAutoTagRuleById,
} from '../../../utils/storage/autoTagRulesRepository.js';
import {
  normalizeAutoTagRules,
  type AutoTagRule,
} from '../../../utils/storage/autoTagRules.js';
import { undoAutoTagRule } from '../../autoTagUndo.js';
import { isServiceError, queryLogs, updateLog } from '../../dashboardSqliteService.js';
import { queryHistory, isServiceError as isHistoryServiceError } from './sqliteHistoryQuery.js';
import type { ClauseStorageQuery } from './collectionScopeResolver.js';
import { pickDefined } from '../../../utils/objectUtils.js';

export type { SavedCollection, AutoTagRule };

/** Event bundle the Panel builds once and hands to the region renderer. */
export interface SavedCollectionsRegionActions {
  /** Save the current conditions under the typed name; returns the in-row failure text. */
  onSave: (name: string) => Promise<{ ok: boolean; error?: string }>;
  /** Recall the stored conditions (no confirm needed — applying is not destructive). */
  onApply: (id: string) => void;
  /** Delete after the panel-side confirm dialog resolves. */
  onDelete: (id: string) => Promise<void>;
  /** Rename in place (same id, query kept, updatedAt stamped). */
  onRename: (id: string, name: string) => Promise<{ ok: boolean; error?: string }>;
  /** Duplicate under a fresh id with the caller's display name. */
  onDuplicate: (id: string, name: string) => Promise<void>;
  /** Add one auto-tag rule from the rule form; returns the in-row failure text. */
  onAddRule: (input: {
    name: string;
    domainSuffix: string;
    urlContains: string;
    titleContains: string;
    tag: string;
    priority: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  /** Flip one rule's enabled flag. */
  onToggleRule: (id: string, enabled: boolean) => Promise<void>;
  /** Delete one rule after the confirm dialog resolves. */
  onDeleteRule: (id: string) => Promise<void>;
  /** Undo one rule: remove its tag from the logged records, prune the log. */
  onUndoRule: (id: string) => Promise<{ ok: boolean; message: string }>;
}

/** Result of preparing the query to persist; an `error` fails the save closed. */
export type SavedCollectionSaveQuery =
  | { query: Record<string, unknown> }
  | { error: string };

/**
 * Narrow inputs the actions module needs from the Panel side. The actions own
 * the repository/SQLite calls; the Panel only supplies the current editor
 * query, the recall dispatch, live data, and a reload hook that repaints the
 * region after a mutation.
 */
export interface SavedCollectionsDeps {
  /** Legacy v1 condition input (kept for direct region-action callers). */
  getQueryInput?: () => CollectionQueryInput;
  /** v2 editor save input; when present this is the single save path. */
  getSaveQuery?: () => SavedCollectionSaveQuery;
  applyCollection: (query: Record<string, unknown>) => void;
  getCollections: () => Record<string, SavedCollection>;
  getRules: () => Record<string, AutoTagRule>;
  reload: () => Promise<void>;
  /** Called after a successful save, before reload (e.g. sync loaded ids). */
  afterSave?: (query: Record<string, unknown>) => void;
}

/** SQLite preview-count source for one clause. */
export async function countForClauseHistory(query: ClauseStorageQuery): Promise<number> {
  const result = await queryHistory({
    ...pickDefined({ search: query.text, tagFilter: query.tagFilter, since: query.dateFrom, until: query.dateTo }),
    limit: 1,
    offset: 0,
    tagInitiated: false,
  });
  if (isHistoryServiceError(result)) throw new Error(result.error);
  return result.data.total;
}

/**
 * Region-owned action bundle for saved collections. Owns save/apply/delete/
 * rename/duplicate and auto-tag rule CRUD + undo so the view has no I/O and the
 * panel only wires mount/load with narrow inputs.
 */
export function createSavedCollectionsActions(deps: SavedCollectionsDeps): SavedCollectionsRegionActions {
  function resolveSaveQuery(): SavedCollectionSaveQuery {
    if (deps.getSaveQuery) return deps.getSaveQuery();
    const input = deps.getQueryInput?.() ?? { searchQuery: '', activeTagFilter: null, selectedDate: null };
    const query = serializeCollectionQuery(input);
    if (!hasCollectionCondition(query)) {
      return { error: t('savedCollectionNoCondition') };
    }
    return { query };
  }

  async function saveCollection(name: string): Promise<{ ok: boolean; error?: string }> {
    // The save captures exactly what panel state holds (search/tag/selected
    // day); an empty condition fails closed instead of saving a no-op recall.
    const prepared = resolveSaveQuery();
    if ('error' in prepared) {
      return { ok: false, error: prepared.error };
    }
    try {
      await upsertSavedCollectionById(newCollectionId(), name, prepared.query, Date.now());
    } catch (error) {
      return { ok: false, error: errorMessage(error) };
    }
    deps.afterSave?.(prepared.query);
    await deps.reload();
    return { ok: true };
  }

  function applySavedCollection(id: string): void {
    const collection = deps.getCollections()[id];
    if (!collection) return;
    deps.applyCollection(collection.query);
  }

  async function deleteSavedCollection(id: string): Promise<void> {
    const collection = deps.getCollections()[id];
    if (!collection) return;
    const confirmed = await showConfirmDialog({
      title: t('savedCollectionsLabel'),
      message: t('savedCollectionDeleteConfirm', [collection.name]),
      confirmLabel: t('savedCollectionDeleteBtn'),
      cancelLabel: t('cancel'),
      dangerous: true,
    });
    if (!confirmed) return;
    try {
      await removeSavedCollectionById(id);
    } catch {
      // Degraded exit: a failed remove keeps the list as-is instead of throwing.
      return;
    }
    await deps.reload();
  }

  async function renameSavedCollection(id: string, name: string): Promise<{ ok: boolean; error?: string }> {
    const collection = deps.getCollections()[id];
    if (!collection) return { ok: false, error: t('savedCollectionSaveError') };
    const trimmed = name.trim();
    if (trimmed === '') return { ok: false, error: t('savedCollectionNameEmpty') };
    try {
      // Same-id upsert keeps the query and createdAt, stamps updatedAt.
      await upsertSavedCollectionById(id, trimmed, collection.query, Date.now());
    } catch (error) {
      return { ok: false, error: errorMessage(error) };
    }
    await deps.reload();
    return { ok: true };
  }

  async function duplicateSavedCollectionAction(id: string, name: string): Promise<void> {
    const trimmed = name.trim() === '' ? t('savedCollectionCopyName', [deps.getCollections()[id]?.name ?? '']) : name.trim();
    try {
      await duplicateSavedCollectionById(id, newCollectionId(), trimmed, Date.now());
    } catch {
      // Degraded exit: a failed duplicate keeps the list as-is instead of throwing.
      return;
    }
    await deps.reload();
  }

  async function addAutoTagRule(input: {
    name: string;
    domainSuffix: string;
    urlContains: string;
    titleContains: string;
    tag: string;
    priority: string;
  }): Promise<{ ok: boolean; error?: string }> {
    const name = input.name.trim();
    const tag = input.tag.trim();
    if (name === '' || tag === '') return { ok: false, error: t('autoTagRuleNameTagRequired') };
    const priority = input.priority.trim() === '' ? 100 : Number(input.priority);
    if (!Number.isFinite(priority)) return { ok: false, error: t('autoTagRuleBadPriority') };
    const rule = normalizeAutoTagRules({
      [newCollectionId()]: {
        name,
        domainSuffix: input.domainSuffix.trim(),
        urlContains: input.urlContains.trim(),
        titleContains: input.titleContains.trim(),
        tag,
        priority,
        enabled: true,
      },
    });
    const id = Object.keys(rule)[0];
    // A rule with no conditions (or a bad tag shape) fails closed here so the
    // store never holds a match-everything rule.
    if (id === undefined || !rule[id]) return { ok: false, error: t('autoTagRuleNoCondition') };
    try {
      await upsertAutoTagRuleById(rule[id] as AutoTagRule);
    } catch (error) {
      return { ok: false, error: errorMessage(error) };
    }
    await deps.reload();
    return { ok: true };
  }

  async function toggleAutoTagRule(id: string, enabled: boolean): Promise<void> {
    const rule = deps.getRules()[id];
    if (!rule) return;
    try {
      await upsertAutoTagRuleById({ ...rule, enabled });
    } catch {
      return;
    }
    await deps.reload();
  }

  async function deleteAutoTagRule(id: string): Promise<void> {
    const rule = deps.getRules()[id];
    if (!rule) return;
    const confirmed = await showConfirmDialog({
      title: t('autoTagRulesLabel'),
      message: t('autoTagRuleDeleteConfirm', [rule.name]),
      confirmLabel: t('autoTagRuleDeleteBtn'),
      cancelLabel: t('cancel'),
      dangerous: true,
    });
    if (!confirmed) return;
    try {
      await removeAutoTagRuleById(id);
    } catch {
      return;
    }
    await deps.reload();
  }

  async function undoAutoTagRuleAction(id: string): Promise<{ ok: boolean; message: string }> {
    const rule = deps.getRules()[id];
    if (!rule) return { ok: false, message: t('savedCollectionSaveError') };
    const confirmed = await showConfirmDialog({
      title: t('autoTagRulesLabel'),
      message: t('autoTagRuleUndoConfirm', [rule.name, rule.tag]),
      confirmLabel: t('autoTagRuleUndoBtn'),
      cancelLabel: t('cancel'),
      dangerous: false,
    });
    if (!confirmed) return { ok: false, message: '' };
    try {
      const applications = await getAutoTagApplications();
      const { removed, pruned } = await undoAutoTagRule(
        {
          queryByTag: async (tag: string) => {
            const result = await queryLogs({ tagFilter: tag, limit: 1000 });
            if (isServiceError(result)) throw new Error(result.error);
            return result.data.rows
              .filter((r): r is typeof r & { id: number } => r.id !== undefined)
              .map((r) => ({ id: r.id, tags: typeof r.tags === 'string' ? r.tags : null, url: r.url }));
          },
          updateTags: async (rowId: number, tags: string) => {
            const result = await updateLog(rowId, { tags });
            if (isServiceError(result)) throw new Error(result.error);
          },
        },
        id,
        rule.tag,
        applications,
      );
      await pruneAutoTagApplications((entry) => !pruned.some(
        (p) => p.ruleId === entry.ruleId && p.url === entry.url && p.at === entry.at,
      ));
      return { ok: true, message: t('autoTagRuleUndoDone', [String(removed)]) };
    } catch (error) {
      return { ok: false, message: errorMessage(error) };
    }
  }

  return {
    onSave: (name) => saveCollection(name),
    onApply: (id) => applySavedCollection(id),
    onDelete: (id) => deleteSavedCollection(id),
    onRename: (id, name) => renameSavedCollection(id, name),
    onDuplicate: (id, name) => duplicateSavedCollectionAction(id, name),
    onAddRule: (input) => addAutoTagRule(input),
    onToggleRule: (id, enabled) => toggleAutoTagRule(id, enabled),
    onDeleteRule: (id) => deleteAutoTagRule(id),
    onUndoRule: (id) => undoAutoTagRuleAction(id),
  };
}

export interface SavedCollectionsLoadResult {
  collections: Record<string, SavedCollection>;
  rules: Record<string, AutoTagRule>;
}

/**
 * Load entry: fetch the stored collections and rules. The Panel owns the
 * single render notification after this resolves.
 */
export async function loadSavedCollectionsRegion(): Promise<SavedCollectionsLoadResult> {
  const [collections, rules] = await Promise.all([getSavedCollections(), getAutoTagRules()]);
  return { collections, rules };
}
