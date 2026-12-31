/**
 * savedCollectionsPanelView.ts
 *
 * Saved-collections region view (PBI 2026-10-23-06; boundary PBI 2027-01-01-19).
 * Region-scoped render entry — same contract as renderPendingRegion: the
 * shell placeholder `<div id="sqlite-saved-collections">` is owned by
 * buildPanelShellHtml, but the id string itself is owned here
 * (SAVED_COLLECTIONS_REGION_ID); the view only re-exports it for the shell.
 * This module fills it. The Panel owns data and actions; this module owns
 * markup, labels, event wiring and render only.
 *
 * Re-rendered wholesale on data change — per-render button wiring is safe
 * because the region's innerHTML is replaced.
 */

import { tOrKey as t } from '../../../utils/i18n.js';
import { escapeHtml } from '../../../utils/htmlEscape.js';
import { escapeCssSelector } from '../../../utils/cssUtils.js';
import { setElementHtml } from '../../../utils/htmlFragment.js';
import { withBusyButton } from './busyButton.js';
import { formatTimestamp } from '../../../utils/pendingRowRenderer.js';
import {
  getConditionLabels,
  describeCollectionQueryV2,
} from './savedCollectionQuery.js';
import type {
  SavedCollection,
  AutoTagRule,
  SavedCollectionsRegionActions,
} from './savedCollectionsPanelActions.js';

export type { SavedCollectionsRegionActions };

/**
 * Canonical owner of the saved-collections region placeholder id. Since PBI
 * 2026-11-01-04 the history shell no longer renders this region; the
 * standalone panel passes its own region id and this constant stays as the
 * region renderer's default (used by the region unit tests).
 */
export const SAVED_COLLECTIONS_REGION_ID = 'sqlite-saved-collections';

function buildSavedRowHtml(collection: SavedCollection): string {
  const summary = describeCollectionQueryV2(collection.query, getConditionLabels());
  const meta = summary !== ''
    ? `${escapeHtml(summary)} — ${escapeHtml(formatTimestamp(collection.updatedAt))}`
    : escapeHtml(formatTimestamp(collection.updatedAt));
  return `<div class="saved-collection-row" data-collection-id="${escapeHtml(collection.id)}">
    <div class="saved-collection-info">
      <span class="saved-collection-name">${escapeHtml(collection.name)}</span>
      <div class="saved-collection-meta">${meta}</div>
    </div>
    <div class="saved-collection-rename hidden">
      <input type="text" class="saved-collection-rename-input" value="${escapeHtml(collection.name)}"
        aria-label="${escapeHtml(t('savedCollectionRenameBtn'))}" />
      <button type="button" class="secondary-btn" data-collection-action="rename-save"
        data-collection-id="${escapeHtml(collection.id)}">${escapeHtml(t('savedCollectionRenameSaveBtn'))}</button>
      <button type="button" class="secondary-btn" data-collection-action="rename-cancel"
        data-collection-id="${escapeHtml(collection.id)}">${escapeHtml(t('cancel'))}</button>
      <span class="saved-collection-rename-error" role="alert"></span>
    </div>
    <div class="saved-collection-actions">
      <button type="button" class="secondary-btn" data-collection-action="apply"
        data-collection-id="${escapeHtml(collection.id)}">${escapeHtml(t('savedCollectionApplyBtn'))}</button>
      <button type="button" class="secondary-btn" data-collection-action="rename"
        data-collection-id="${escapeHtml(collection.id)}">${escapeHtml(t('savedCollectionRenameBtn'))}</button>
      <button type="button" class="secondary-btn" data-collection-action="duplicate"
        data-collection-id="${escapeHtml(collection.id)}">${escapeHtml(t('savedCollectionDuplicateBtn'))}</button>
      <button type="button" class="secondary-btn" data-collection-action="delete"
        data-collection-id="${escapeHtml(collection.id)}" aria-label="${escapeHtml(t('savedCollectionDeleteBtn'))}">${escapeHtml(t('savedCollectionDeleteBtn'))}</button>
    </div>
  </div>`;
}

function describeRuleConditions(rule: AutoTagRule): string {
  const parts: string[] = [];
  if (rule.domainSuffix !== undefined) parts.push(`domain:${rule.domainSuffix}`);
  if (rule.urlContains !== undefined) parts.push(`url:${rule.urlContains}`);
  if (rule.titleContains !== undefined) parts.push(`title:${rule.titleContains}`);
  return parts.join(' + ');
}

function buildRuleRowHtml(rule: AutoTagRule): string {
  return `<div class="auto-tag-rule-row" data-rule-id="${escapeHtml(rule.id)}">
    <div class="auto-tag-rule-info">
      <span class="auto-tag-rule-name">${escapeHtml(rule.name)}</span>
      <div class="auto-tag-rule-meta">${escapeHtml(describeRuleConditions(rule))} → #${escapeHtml(rule.tag)} · ${escapeHtml(t('autoTagRulePriority', [String(rule.priority)]))}</div>
    </div>
    <div class="auto-tag-rule-actions">
      <label class="auto-tag-rule-enabled">
        <input type="checkbox" data-rule-action="toggle" data-rule-id="${escapeHtml(rule.id)}"${rule.enabled ? ' checked' : ''}
          aria-label="${escapeHtml(t('autoTagRuleEnableLabel'))}" />
      </label>
      <button type="button" class="secondary-btn" data-rule-action="undo"
        data-rule-id="${escapeHtml(rule.id)}">${escapeHtml(t('autoTagRuleUndoBtn'))}</button>
      <button type="button" class="secondary-btn" data-rule-action="delete"
        data-rule-id="${escapeHtml(rule.id)}" aria-label="${escapeHtml(t('autoTagRuleDeleteBtn'))}">${escapeHtml(t('autoTagRuleDeleteBtn'))}</button>
    </div>
    <span class="auto-tag-rule-message" role="status"></span>
  </div>`;
}

function buildRulesSectionHtml(rules: Record<string, AutoTagRule>): string {
  const entries = Object.values(rules).sort((a, b) =>
    (a.priority === b.priority ? (a.id < b.id ? -1 : 1) : a.priority - b.priority));
  const list = entries.length > 0
    ? entries.map((r) => buildRuleRowHtml(r)).join('')
    : `<div class="auto-tag-rules-empty">${escapeHtml(t('autoTagRulesEmpty'))}</div>`;
  return `<div class="auto-tag-rules-section">
    <h4 data-i18n="autoTagRulesLabel">${escapeHtml(t('autoTagRulesLabel'))}</h4>
    <p class="auto-tag-rules-help" data-i18n="autoTagRulesHelp">${escapeHtml(t('autoTagRulesHelp'))}</p>
    <div class="auto-tag-rule-form">
      <input type="text" class="auto-tag-rule-name" placeholder="${escapeHtml(t('autoTagRuleNamePlaceholder'))}"
        aria-label="${escapeHtml(t('autoTagRuleNamePlaceholder'))}" />
      <input type="text" class="auto-tag-rule-domain" placeholder="${escapeHtml(t('autoTagRuleDomainPlaceholder'))}"
        aria-label="${escapeHtml(t('autoTagRuleDomainPlaceholder'))}" />
      <input type="text" class="auto-tag-rule-url" placeholder="${escapeHtml(t('autoTagRuleUrlPlaceholder'))}"
        aria-label="${escapeHtml(t('autoTagRuleUrlPlaceholder'))}" />
      <input type="text" class="auto-tag-rule-title" placeholder="${escapeHtml(t('autoTagRuleTitlePlaceholder'))}"
        aria-label="${escapeHtml(t('autoTagRuleTitlePlaceholder'))}" />
      <input type="text" class="auto-tag-rule-tag" placeholder="${escapeHtml(t('autoTagRuleTagPlaceholder'))}"
        aria-label="${escapeHtml(t('autoTagRuleTagPlaceholder'))}" />
      <input type="text" class="auto-tag-rule-priority" placeholder="${escapeHtml(t('autoTagRulePriorityPlaceholder'))}"
        aria-label="${escapeHtml(t('autoTagRulePriorityPlaceholder'))}" inputmode="numeric" />
      <button type="button" class="secondary-btn" data-rule-action="add">${escapeHtml(t('autoTagRuleAddBtn'))}</button>
      <span class="auto-tag-rule-form-error" role="alert"></span>
    </div>
    <div class="auto-tag-rules-list">${list}</div>
  </div>`;
}

function buildRegionInnerHtml(
  collections: Record<string, SavedCollection>,
  rules: Record<string, AutoTagRule>,
): string {
  const entries = Object.values(collections).sort((a, b) => b.updatedAt - a.updatedAt);
  const list = entries.length > 0
    ? entries.map((c) => buildSavedRowHtml(c)).join('')
    : `<div class="saved-collections-empty">${escapeHtml(t('savedCollectionsEmpty'))}<p class="saved-collections-first-guide">${escapeHtml(t('savedCollectionsFirstGuide'))}</p></div>`;
  return `<div class="saved-collections-section">
    <h4 data-i18n="savedCollectionsLabel">${escapeHtml(t('savedCollectionsLabel'))}</h4>
    <p class="saved-collections-help" data-i18n="savedCollectionsHelp">${escapeHtml(t('savedCollectionsHelp'))}</p>
    <div class="saved-collections-save">
      <input type="text" class="saved-collection-name-input"
        placeholder="${escapeHtml(t('savedCollectionNamePlaceholder'))}"
        aria-label="${escapeHtml(t('savedCollectionNamePlaceholder'))}" />
      <button type="button" class="secondary-btn" data-collection-action="save">${escapeHtml(t('savedCollectionSaveBtn'))}</button>
      <span class="saved-collection-save-error" role="alert"></span>
    </div>
    <div class="saved-collections-list">${list}</div>
    ${buildRulesSectionHtml(rules)}
  </div>`;
}

/**
 * Region-scoped render entry for saved collections and auto-tag rules. The
 * shell placeholder is owned by buildPanelShellHtml (history) or by the
 * standalone panel section (PBI 2026-11-01-01, which passes its own region
 * id); this function fills it and wires the save / apply / delete / rename /
 * duplicate / rule controls. In-row failure text survives until the next
 * wholesale re-render (a successful mutation replaces the region).
 */
export function renderSavedCollectionsRegion(
  container: HTMLElement,
  collections: Record<string, SavedCollection>,
  rules: Record<string, AutoTagRule>,
  actions: SavedCollectionsRegionActions,
  regionId: string = SAVED_COLLECTIONS_REGION_ID,
): void {
  const region = container.querySelector(`#${escapeCssSelector(regionId)}`);
  if (!(region instanceof HTMLElement)) return;

  setElementHtml(region, buildRegionInnerHtml(collections, rules));

  const saveButton = region.querySelector<HTMLButtonElement>('[data-collection-action="save"]');
  const nameInput = region.querySelector<HTMLInputElement>('.saved-collection-name-input');
  const errorSpan = region.querySelector<HTMLElement>('.saved-collection-save-error');
  if (saveButton && nameInput) {
    saveButton.addEventListener('click', () => {
      void (async () => {
        const name = nameInput.value.trim();
        if (name === '') {
          // Fail closed with an in-panel reason instead of a silent no-op,
          // so a first-time save without a name explains itself (PBI 2026-11-01-05).
          if (errorSpan) errorSpan.textContent = t('savedCollectionNameEmpty');
          return;
        }
        // Success replaces the region wholesale, so the button intentionally
        // stays busy; failure restores it via the seam before painting.
        try {
          await withBusyButton(
            saveButton,
            async () => {
              const result = await actions.onSave(name);
              if (!result.ok) {
                throw new Error(result.error ?? t('savedCollectionSaveError'));
              }
            },
            { restoreOnSuccess: false },
          );
        } catch (error) {
          if (errorSpan) {
            errorSpan.textContent = error instanceof Error ? error.message : t('savedCollectionSaveError');
          }
        }
      })();
    });
  }

  for (const button of Array.from(
    region.querySelectorAll<HTMLButtonElement>(
      '[data-collection-action="apply"], [data-collection-action="delete"], [data-collection-action="rename"], [data-collection-action="duplicate"], [data-collection-action="rename-save"], [data-collection-action="rename-cancel"]',
    ),
  )) {
    const id = button.dataset.collectionId ?? '';
    const action = button.dataset.collectionAction;
    button.addEventListener('click', () => {
      if (id === '') return;
      if (action === 'apply') {
        actions.onApply(id);
        return;
      }
      const row = button.closest('.saved-collection-row');
      if (action === 'rename') {
        // Inline edit swaps inside the row — no region re-render, so the
        // input keeps focus while the rename editor is open.
        row?.querySelector('.saved-collection-info')?.classList.add('hidden');
        row?.querySelector('.saved-collection-actions')?.classList.add('hidden');
        row?.querySelector('.saved-collection-rename')?.classList.remove('hidden');
        row?.querySelector<HTMLInputElement>('.saved-collection-rename-input')?.focus();
        return;
      }
      if (action === 'rename-cancel') {
        row?.querySelector('.saved-collection-info')?.classList.remove('hidden');
        row?.querySelector('.saved-collection-actions')?.classList.remove('hidden');
        row?.querySelector('.saved-collection-rename')?.classList.add('hidden');
        return;
      }
      if (action === 'rename-save') {
        const input = row?.querySelector<HTMLInputElement>('.saved-collection-rename-input');
        const error = row?.querySelector<HTMLElement>('.saved-collection-rename-error');
        void (async () => {
          const result = await actions.onRename(id, input?.value ?? '');
          if (!result.ok && error) error.textContent = result.error ?? t('savedCollectionSaveError');
        })();
        return;
      }
      if (action === 'duplicate') {
        void (async () => {
          button.disabled = true;
          try {
            // The display name is resolved panel-side (copy suffix i18n).
            await actions.onDuplicate(id, '');
          } finally {
            button.disabled = false;
          }
        })();
        return;
      }
      void (async () => {
        button.disabled = true;
        try {
          await actions.onDelete(id);
        } finally {
          // The wholesale re-render after a successful delete replaces this
          // button; restoring it here keeps a failed run clickable again.
          button.disabled = false;
        }
      })();
    });
  }

  wireRuleControls(region, actions);
}

function queryRuleInput(region: HTMLElement, cls: string): string {
  return region.querySelector<HTMLInputElement>(`.${cls}`)?.value.trim() ?? '';
}

function wireRuleControls(region: HTMLElement, actions: SavedCollectionsRegionActions): void {
  const addButton = region.querySelector<HTMLButtonElement>('[data-rule-action="add"]');
  const formError = region.querySelector<HTMLElement>('.auto-tag-rule-form-error');
  addButton?.addEventListener('click', () => {
    void (async () => {
      addButton.disabled = true;
      try {
        const result = await actions.onAddRule({
          name: queryRuleInput(region, 'auto-tag-rule-name'),
          domainSuffix: queryRuleInput(region, 'auto-tag-rule-domain'),
          urlContains: queryRuleInput(region, 'auto-tag-rule-url'),
          titleContains: queryRuleInput(region, 'auto-tag-rule-title'),
          tag: queryRuleInput(region, 'auto-tag-rule-tag'),
          priority: queryRuleInput(region, 'auto-tag-rule-priority'),
        });
        if (!result.ok && formError) formError.textContent = result.error ?? t('savedCollectionSaveError');
      } finally {
        // Success replaces the region wholesale; failure keeps it clickable.
        addButton.disabled = false;
      }
    })();
  });

  for (const toggle of Array.from(region.querySelectorAll<HTMLInputElement>('[data-rule-action="toggle"]'))) {
    const id = toggle.dataset.ruleId ?? '';
    toggle.addEventListener('change', () => {
      if (id === '') return;
      void actions.onToggleRule(id, toggle.checked);
    });
  }

  for (const button of Array.from(region.querySelectorAll<HTMLButtonElement>('[data-rule-action="delete"], [data-rule-action="undo"]'))) {
    const id = button.dataset.ruleId ?? '';
    const action = button.dataset.ruleAction;
    button.addEventListener('click', () => {
      if (id === '') return;
      void (async () => {
        button.disabled = true;
        try {
          if (action === 'undo') {
            const message = button.closest('.auto-tag-rule-row')?.querySelector<HTMLElement>('.auto-tag-rule-message');
            const result = await actions.onUndoRule(id);
            if (message) message.textContent = result.message;
          } else {
            await actions.onDeleteRule(id);
          }
        } finally {
          button.disabled = false;
        }
      })();
    });
  }
}
