/**
 * aiProviderCatalogView.ts
 * Catalog-driven builders for the options-page AI provider UI.
 *
 * Both layouts (A: unified, B: per-provider accordion) call these instead of
 * hand-maintaining `<option>` groups, per-provider `<div>`s, and visibility
 * if-chains. Adding a provider = one PROVIDER_REGISTRY row + i18n keys.
 *
 * Element ids and data-* attributes match the former static markup in
 * entrypoints/options/index.html exactly, so existing binding
 * (settingsFormBinding, fieldValidation, preset/models-dev handlers) is
 * untouched. Every builder calls applyI18n() on its subtree because the
 * page-level applyI18n ran at load, before these nodes existed.
 */

import {
  PROVIDER_CATALOG,
  PROVIDER_VIEW_METADATA,
  resolveRecommendedModel,
  type ProviderCatalogEntry,
  type ProviderViewMetadata,
} from '../utils/storage/providerCatalogData.js';
import type { ProviderId } from '../utils/storage/types.js';
import { getMessageOr } from '../utils/i18n.js';
import { applyI18n } from '../utils/i18n-dom.js';
import { requestModelReset } from './modelReset.js';

/**
 * Deterministic storageKey → inputId conversion (snake_case → camelCase).
 * Replaces the former KEY_TO_INPUT_ID manual map; catalog owns the mapping
 * via storageKey fields, view derives the DOM id.
 */
function storageKeyToInputId(key: string): string {
  return key.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

export function providerIdsInOrder(): ProviderId[] {
  return [...PROVIDER_CATALOG.keys()];
}

export interface RenderOptionsConfig {
  /** Prepend `<option value="">` (Not set). */
  includeNone?: boolean;
  /** Only entries with supportsCustomPrompt, and prepend `<option value="all">`. */
  customPrompt?: boolean;
}

/**
 * Rebuild a provider `<select>`'s `<option>` list from the catalog, preserving
 * the current value when the option still exists.
 */
export function renderProviderOptions(sel: HTMLSelectElement, cfg: RenderOptionsConfig = {}): void {
  const prev = sel.value;
  sel.textContent = '';

  if (cfg.customPrompt) {
    sel.appendChild(makeOption('all', getMessageOr('promptProviderAll', 'All Providers')));
  } else if (cfg.includeNone) {
    sel.appendChild(makeOption('', getMessageOr('providerPriorityNone', 'Not set')));
  }

  for (const [id, entry] of PROVIDER_CATALOG) {
    if (cfg.customPrompt && !entry.supportsCustomPrompt) continue;
    sel.appendChild(makeOption(id, getMessageOr(entry.labelI18nKey, entry.label)));
  }

  if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
}

/**
 * Render one provider's settings form into `container`. Sets
 * `container.id = "<providerId>Settings"` to match the former markup.
 */
export function renderProviderSettings(container: HTMLElement, providerId: ProviderId): void {
  const entry = PROVIDER_CATALOG.get(providerId);
  if (!entry) return;

  container.textContent = '';
  container.id = `${providerId}Settings`;
  // View-only values read from the canonical PROVIDER_VIEW_METADATA map
  // (never from the catalog entry). Empty string opts out (gemini renders
  // without a class); an id without metadata falls back to 'openai-settings'.
  const cssClass = PROVIDER_VIEW_METADATA.get(providerId)?.cssClass ?? 'openai-settings';
  if (cssClass !== '') container.classList.add(cssClass);

  switch (entry.settingsBlockKind) {
    case 'built-in-ai':
      container.appendChild(helpText('builtInAiHelp'));
      break;
    case 'models-dev':
      buildModelsDevBlock(container, entry);
      break;
    default:
      buildGenericBlock(container, providerId, entry, PROVIDER_VIEW_METADATA.get(providerId) ?? {});
  }

  applyI18n(container);
}

// ---------------------------------------------------------------------------

function makeOption(value: string, text: string): HTMLOptionElement {
  const o = document.createElement('option');
  o.value = value;
  o.textContent = text;
  return o;
}

function formGroup(...children: HTMLElement[]): HTMLDivElement {
  const g = document.createElement('div');
  g.className = 'form-group';
  g.append(...children);
  return g;
}

function label(forId: string, i18nKey: string): HTMLLabelElement {
  const l = document.createElement('label');
  l.htmlFor = forId;
  l.setAttribute('data-i18n', i18nKey);
  return l;
}

function input(opts: {
  id: string;
  type: 'text' | 'password';
  storageKey: string;
  placeholderKey?: string | undefined;
}): HTMLInputElement {
  const el = document.createElement('input');
  el.type = opts.type;
  el.id = opts.id;
  el.setAttribute('data-storage-key', opts.storageKey);
  if (opts.placeholderKey) el.setAttribute('data-i18n-input-placeholder', opts.placeholderKey);
  return el;
}

function helpText(i18nKey: string): HTMLParagraphElement {
  const p = document.createElement('p');
  p.className = 'help-text';
  p.setAttribute('data-i18n', i18nKey);
  return p;
}

function buildGenericBlock(
  container: HTMLElement,
  providerId: ProviderId,
  entry: ProviderCatalogEntry,
  meta: ProviderViewMetadata,
): void {
  if (meta.helpI18nKey) container.appendChild(helpText(meta.helpI18nKey));
  if (entry.baseUrlKey) {
    const id = storageKeyToInputId(entry.baseUrlKey);
    container.appendChild(formGroup(
      label(id, 'baseUrl'),
      input({ id, type: 'text', storageKey: entry.baseUrlKey, placeholderKey: entry.fieldPlaceholders?.baseUrl }),
    ));
  }
  if (entry.apiKeyKey && entry.requiresApiKey) {
    const id = storageKeyToInputId(entry.apiKeyKey);
    container.appendChild(formGroup(
      label(id, entry.apiKeyLabelI18nKey ?? 'aiApiKey'),
      input({ id, type: 'password', storageKey: entry.apiKeyKey, placeholderKey: entry.fieldPlaceholders?.apiKey }),
    ));
  }
  if (entry.modelKey) {
    const id = storageKeyToInputId(entry.modelKey);
    const modelInput = input({ id, type: 'text', storageKey: entry.modelKey, placeholderKey: entry.fieldPlaceholders?.model });
    const group = formGroup(label(id, 'modelName'), modelInput);
    // PBI 2026-12-02-04: 保存済みの旧既定モデル (gemini-1.5-flash 等) から
    // 既定追従に戻す導線。空欄保存の誤操作保護があるため、欄を空にするだけ
    // では既定に戻せない。リセットは意図マーカー (modelReset.ts) を付け、
    // 次の保存で当該キーが null になり provider の ?? フォールバックが
    // resolveRecommendedModel の値に落ちる。推奨モデルのないローカル系
    // (lm-studio / ollama) と models-dev ブロックには出さない。
    if (resolveRecommendedModel(providerId) !== '') {
      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'small-btn';
      resetBtn.setAttribute('data-i18n', 'resetModelToRecommended');
      const hint = document.createElement('p');
      hint.className = 'help-text hidden';
      // 動的に現れる状態説明: スクリーンリーダーにも届ける (WCAG 4.1.3)。
      hint.setAttribute('role', 'status');
      hint.setAttribute('data-i18n', 'modelResetHint');
      resetBtn.addEventListener('click', () => {
        requestModelReset(entry.modelKey);
        hint.classList.remove('hidden');
      });
      group.append(resetBtn, hint);
    }
    container.appendChild(group);
  }

  // Extra fields driven by PROVIDER_VIEW_METADATA (e.g. geminiApiVersion),
  // no providerId branch
  if (meta.extraFields) {
    for (const field of meta.extraFields) {
      const extraInput = input({ id: field.inputId, type: field.type, storageKey: field.storageKey });
      if (field.placeholder) extraInput.placeholder = field.placeholder;
      if (field.a11y) {
        extraInput.setAttribute('aria-invalid', 'false');
        extraInput.setAttribute('aria-describedby', field.a11y.describedBy);
        const note = helpText(field.a11y.noteI18nKey);
        note.id = field.a11y.noteId;
        const err = document.createElement('div');
        err.id = field.a11y.errorId;
        err.className = 'field-error';
        err.setAttribute('role', 'alert');
        container.appendChild(formGroup(label(field.inputId, field.labelI18nKey), extraInput, note, err));
      } else {
        container.appendChild(formGroup(label(field.inputId, field.labelI18nKey), extraInput));
      }
    }
  }
}

function buildModelsDevBlock(container: HTMLElement, entry: ProviderCatalogEntry): void {
  // Description + "Select Provider" button
  const descLabel = document.createElement('label');
  descLabel.setAttribute('data-i18n', 'modelsDevDescription');
  const selectBtn = document.createElement('button');
  selectBtn.type = 'button';
  selectBtn.id = 'openModelsDevDialogBtn';
  selectBtn.className = 'secondary-btn';
  selectBtn.setAttribute('data-i18n', 'selectProvider');
  container.appendChild(formGroup(descLabel, selectBtn));

  // Selected provider info (hidden until a provider is picked)
  const info = document.createElement('div');
  info.id = 'selectedProviderInfo';
  info.className = 'selected-provider-info hidden';
  const infoLabel = document.createElement('label');
  infoLabel.setAttribute('data-i18n', 'selectedProviderInfo');
  const infoDisplay = document.createElement('div');
  infoDisplay.id = 'providerInfoDisplay';
  infoDisplay.className = 'provider-display';
  info.append(infoLabel, infoDisplay);
  container.appendChild(info);

  // Base URL + presets
  const baseUrlKey = entry.baseUrlKey ?? 'provider_base_url';
  const baseInput = input({ id: 'providerBaseUrl', type: 'text', storageKey: baseUrlKey, placeholderKey: entry.fieldPlaceholders?.baseUrl });
  const lmBtn = presetButton('lmStudioPresetBtn', 'lmStudioPreset');
  const ollamaBtn = presetButton('ollamaPresetBtn', 'ollamaPreset');
  container.appendChild(formGroup(label('providerBaseUrl', 'baseUrl'), baseInput, lmBtn, ollamaBtn));

  // API key
  if (entry.apiKeyKey) {
    container.appendChild(formGroup(
      label('providerApiKey', 'apiKey'),
      input({ id: 'providerApiKey', type: 'password', storageKey: entry.apiKeyKey, placeholderKey: entry.fieldPlaceholders?.apiKey }),
    ));
  }

  // Model (optional)
  if (entry.modelKey) {
    container.appendChild(formGroup(
      label('providerModel', 'modelName'),
      input({ id: 'providerModel', type: 'text', storageKey: entry.modelKey, placeholderKey: entry.fieldPlaceholders?.model }),
    ));
  }
}

function presetButton(id: string, i18nKey: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.id = id;
  b.className = 'small-btn';
  b.setAttribute('data-i18n', i18nKey);
  return b;
}
