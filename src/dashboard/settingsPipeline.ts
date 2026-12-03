/**
 * settingsPipeline.ts
 * Shared settings save pipeline for dashboard panels.
 *
 * Consolidates the repeated read→merge→save→refresh pattern found in
 * handleSaveOnly, handleTestAi, and handleTestLocalMarkdown.
 */

import { settingsRepository } from '../utils/storage/SettingsRepository.js';
import { StorageKeys } from '../utils/storage/types.js';
import { saveSettingsAndRefreshDomainFilterCache } from '../utils/storage/domainFilterCache.js';
import { extractSettingsFromInputs, extractLocalMarkdownExportTiming, isProviderConnectionField, type ValidationSchema } from '../utils/settingsFormBinding.js';
import { GENERAL_SETTINGS_SCHEMA } from '../utils/settingsSchemas.js';
import { GENERAL_SETTINGS_FIELDS, getDescriptorByElementId } from './settings/fieldDescriptor.js';
import { renderPriorityWarnings } from './aiProviderB/priorityListView.js';
import { collectCurrentProviderPrioritySlots, isBPriorityListActive } from './providerPrioritySlots.js';
import { clearAllFieldErrors, validateAllFields, setFieldError, ErrorPair } from './settings/fieldValidation.js';
import { collectModelResetKeys, clearModelResetMarkers } from './modelReset.js';
import { getMessage, getMessageOr } from '../utils/i18n.js';
import { isLoopbackHost } from '../utils/obsidianConfigValidator.js';
import { logInfo } from '../utils/logger/api.js';
import { showConfirmDialog } from './utils/confirmDialog.js';
import { confirmNewProviderBaseUrls } from './providerOriginConfirmation.js';
import { showStatus } from '../utils/ui/settingsUiHelper.js';

/**
 * General settings validation schema — derived from the descriptor table
 * (settings/fieldDescriptor.ts), which is the single source of truth for the
 * 7 element/error IDs that were previously hardcoded here. The same table also
 * drives fieldValidation's validation sweep, so the clear targets here cannot
 * drift from the fields that raise them.
 */
export const GENERAL_SETTINGS_VALIDATION_FIELDS: ValidationSchema =
  GENERAL_SETTINGS_FIELDS.map(({ storageKey, elementId, errorId }) => ({
    storageKey,
    elementId,
    errorId,
  }));

/**
 * Resolve a ValidationSchema into ErrorPair[] (element, errorId) by looking
 * up each element ID in the DOM.
 */
function resolveValidationPairs(schema: ValidationSchema): ErrorPair[] {
  return schema.map((field) => [
    document.getElementById(field.elementId) as HTMLInputElement | null,
    field.errorId,
  ]);
}

/**
 * Save-failure wording, defined once for the four call sites that render a
 * saveDashboardSettings failure into the general-settings status area. Each of
 * them used to re-spell the same i18n key and fallback inline, so the wording
 * could drift per call site.
 */
const SAVE_ERROR_MESSAGES: Readonly<Record<string, readonly [key: string, fallback: string]>> = {
  aiProviderPriority1Required: ['aiProviderPriority1Required', 'Priority 1 is required'],
  aiProviderPriorityDuplicateWarning: ['aiProviderPriorityDuplicateWarning', 'Duplicate provider and model'],
};

/**
 * Numeric retention keys whose form value coerces `''|undefined → null` and
 * any other string via `Number()`. Adding a 5th key is one row here — the
 * save path loops this table so coercion cannot be forgotten per key.
 */
export const NUMERIC_TO_NULL: ReadonlyArray<string> = [
  StorageKeys.SQLITE_RETENTION_DAYS,
  StorageKeys.SQLITE_MAX_RECORDS,
  StorageKeys.CONTENT_RETENTION_DAYS,
  StorageKeys.CONTENT_MAX_RECORDS,
];

/** Apply the NUMERIC_TO_NULL coercion to an extracted settings delta. */
export function applyNumericNullCoercion(newSettings: Record<string, unknown>): void {
  for (const key of NUMERIC_TO_NULL) {
    const raw = newSettings[key];
    newSettings[key] = raw === '' || raw === undefined ? null : Number(raw);
  }
}

/**
 * Render the B-layout priority warnings (duplicate + P1-required) into the
 * B list container. Delegates to the single render path owned by the view
 * module so the live validation and the save path cannot drift.
 */
export function renderBPriorityWarnings(bList: HTMLElement): { p1Empty: boolean } {
  return renderPriorityWarnings(bList);
}

/** Message for a saveDashboardSettings failure; unknown errors share one text. */
export function saveErrorText(error: string | undefined): string {
  const entry = error ? SAVE_ERROR_MESSAGES[error] : undefined;
  if (entry) return getMessageOr(entry[0], entry[1]);
  return getMessageOr('saveError', 'Save error');
}

/**
 * PBI 2026-10-23-02: read the per-media threshold inputs into one override
 * map. Only non-empty numeric fields become overrides, so an input the user
 * left blank keeps the media default in force at send time (縮退の出口).
 */
export function collectMediaThresholdOverrides(): Record<string, Record<string, number>> {
  const overrides: Record<string, Record<string, number>> = {};
  const rows: Array<{ id: string; kind: string; metric: string }> = [
    { id: 'mediaThresholdVideo', kind: 'video', metric: 'minDuration' },
    { id: 'mediaThresholdPdf', kind: 'pdf', metric: 'minPdfPages' },
    { id: 'mediaThresholdCode', kind: 'code', metric: 'minCodeCopies' },
  ];
  for (const { id, kind, metric } of rows) {
    const input = document.getElementById(id) as HTMLInputElement | null;
    const raw = input?.value?.trim();
    if (raw === undefined || raw === '') continue;
    const value = Number.parseInt(raw, 10);
    if (Number.isNaN(value) || value < 0) continue;
    (overrides[kind] ??= {})[metric] = value;
  }
  return overrides;
}

export interface SaveSettingsOptions {
  /** CSS selector for the settings form container. Defaults to '#panel-general'. */
  formSelector?: string;
  /** Whether to extract local markdown export timing. Defaults to true. */
  includeTiming?: boolean;
  /** Extra validation pairs (input, errorId) to clear before validation. */
  extraValidationPairs?: ErrorPair[];
  /** Called after successful save. */
  onSuccess?: () => void;
}

export interface SaveSettingsResult {
  success: boolean;
  error?: string;
  /**
   * True when the write landed after coalescing at least one CAS conflict —
   * the delta was re-applied on the re-derived fresh base (PBI 2026-10-18-12,
   * Scenario 5). Callers surface it so a coalesced save never looks like a
   * plain silent success.
   */
  conflictCoalesced?: boolean;
}

/**
 * Read settings from the dashboard form, merge with current settings,
 * persist, and refresh dependent schedulers.
 *
 * @returns { success: true } on success, or { success: false, error } on failure.
 */
export async function saveDashboardSettings(options: SaveSettingsOptions = {}): Promise<SaveSettingsResult> {
  const {
    formSelector = '#panel-general',
    includeTiming = true,
    extraValidationPairs = [],
  } = options;

  const pairs = resolveValidationPairs(GENERAL_SETTINGS_VALIDATION_FIELDS);
  // Guard inputs resolve through the descriptor table by elementId, not by
  // position (PBI 2026-12-03-15): reordering GENERAL_SETTINGS_FIELDS can no
  // longer feed the HTTP/loopback guard a different field. A missing row
  // degrades to a null input — the same no-input path the indexed lookup had.
  const inputFor = (elementId: string): HTMLInputElement | null => {
    const descriptor = getDescriptorByElementId(elementId);
    return descriptor ? (document.getElementById(descriptor.elementId) as HTMLInputElement | null) : null;
  };
  const protocolInput = inputFor('protocol');
  const obsidianHostInput = inputFor('obsidianHost');

  const errorPairs: ErrorPair[] = [
    ...pairs,
    ...extraValidationPairs,
  ];

  clearAllFieldErrors(errorPairs);

  if (!validateAllFields()) {
    return { success: false, error: 'validation_failed' };
  }

  // HTTP プロトコルが選択されている場合、確認ダイアログを表示
  const protocolValue = protocolInput?.value?.trim().toLowerCase();
  if (protocolValue === 'http') {
    // Cross-check with the host field: buildFromSettings blocks plaintext
    // HTTP to non-loopback hosts, so saving such a config would produce a
    // setting that fails at sync time. Reject at save time with the same
    // rule (single source of truth: isLoopbackHost).
    const hostValue = obsidianHostInput?.value?.trim() ?? '';
    if (obsidianHostInput && hostValue !== '' && !isLoopbackHost(hostValue)) {
      setFieldError(obsidianHostInput, 'obsidianHostError', getMessage('errorHttpNonLoopback'));
      return { success: false, error: 'http_non_loopback_blocked' };
    }
    const confirmed = await showConfirmDialog({
      title: getMessageOr('warningTitle', 'Warning'),
      message: getMessage('confirmProtocolHttp'),
      confirmLabel: getMessageOr('save', 'Save'),
      cancelLabel: getMessageOr('cancel', 'Cancel')});
    if (!confirmed) {
      return { success: false, error: 'http_confirm_cancelled' };
    }
  }

  const formContainer = (document.querySelector(formSelector) ?? document.body) as HTMLElement;
  const newSettings = extractSettingsFromInputs(formContainer, GENERAL_SETTINGS_SCHEMA);
  // Single snapshot shared by the layout gate and the empty-value guard
  // below — one fetch per save instead of two reads of the same state.
  const currentSettings = await settingsRepository.getAll();
  // A/B collection lives in collectCurrentProviderPrioritySlots; the gate
  // below only guards the B validation UI + P1 save block, not collection.
  // Direct typed index: Settings already maps this key to 'a' | 'b'.
  const layout = currentSettings[StorageKeys.AI_PROVIDER_LAYOUT];
  const bList = document.getElementById('bPriorityList') as HTMLElement | null;
  // Throw semantics (PBI 2026-10-02-09; B-throw unified): any collector
  // failure (A or B) propagates out of collectCurrentProviderPrioritySlots.
  // A failed collection must abort the save as { success: false } (rendered
  // by callers via saveErrorText's generic saveError text) rather than
  // persist a silently-blanked priority list while the B UI still shows rows.
  try {
    newSettings[StorageKeys.AI_PROVIDER_PRIORITY_LIST] = collectCurrentProviderPrioritySlots({ layout, bList });
  } catch {
    logInfo('Provider priority collection failed; aborting save', { layout }, 'settingsPipeline');
    return { success: false, error: 'collector_failed' };
  }
  // PBI 2026-10-23-02: per-media-kind threshold overrides ride the same save
  // (one map from three inputs; empty fields contribute nothing, so the
  // defaults stay in force for every kind the user left blank).
  newSettings[StorageKeys.MEDIA_THRESHOLDS] = collectMediaThresholdOverrides();
  if (isBPriorityListActive(layout, bList)) {
    // Bレイアウト時の保存ブロック: P1必須（Spec §6）。Aは従来通りフォールバックでgeminiのためブロックしない。
    const { p1Empty } = renderBPriorityWarnings(bList);
    if (p1Empty) {
      // status エリアにも表示して保存を中断
      const statusEl = document.getElementById('status') as HTMLElement | null;
      if (statusEl) {
        showStatus(statusEl, saveErrorText('aiProviderPriority1Required'), 'error', { autoClear: false });
      }
      return { success: false, error: 'aiProviderPriority1Required' };
    }
  }

  if (includeTiming) {
    const timing = extractLocalMarkdownExportTiming();
    if (timing) newSettings[StorageKeys.LOCAL_MARKDOWN_EXPORT_TIMING] = timing;
  }

  // Convert retention select values: "" → null, numeric string → number
  applyNumericNullCoercion(newSettings as Record<string, unknown>);

  // Guard: never blank a stored provider connection field (base URL / model /
  // API key) with an empty extracted value. An empty input on save means the
  // field was not populated (a UI-desync bug — e.g. the B-layout accordion
  // regression), not an intentional clear. Without this, "Save" wiped
  // openai_base_url / openai_model for users who opened a broken form.
  //
  // PBI 2026-12-02-04 (model reset): inputs marked data-model-reset-pending
  // carry an explicit "unset this model key" intent, so they bypass the guard
  // and are written as null — not ''. The provider constructors fall back to
  // their recommended default on null/absent only (GeminiProvider's `??`,
  // generic OpenAI's str()), while '' would be used verbatim and break every
  // summary call. For unmarked fields the guard also treats a stored null as
  // present: null is the deliberate "follow the default" state the reset
  // produced, and an empty extracted value must not clobber it back to ''.
  const resetModelKeys = new Set(collectModelResetKeys(formContainer));
  for (const key of resetModelKeys) {
    // Only an empty (or absent) extraction carries the reset intent: if the
    // user re-typed a model name after clicking the reset button, the typed
    // value wins and the marker is silently consumed on save (review fix,
    // PR #231). Writing null unconditionally would discard their input.
    const extracted = (newSettings as Record<string, unknown>)[key];
    if (extracted === undefined || extracted === '') {
      (newSettings as Record<string, unknown>)[key] = null;
    }
  }
  for (const key of Object.keys(newSettings)) {
    if (!isProviderConnectionField(key)) continue;
    if (resetModelKeys.has(key)) continue;
    const next = newSettings[key];
    const cur = (currentSettings as Record<string, unknown>)[key];
    const nextEmpty = next === '' || next === undefined || next === null;
    const curPresent = cur !== undefined && cur !== '';
    if (nextEmpty && curPresent) {
      delete newSettings[key];
      logInfo(
        'Skipped overwriting a stored provider connection field with an empty value',
        { key },
        'settingsPipeline',
      );
    }
  }

  // Provider origin authorization (VULN-002 fix): a base URL whose origin is
  // new (not pinned, not loopback, not yet confirmed) requires the explicit
  // user acknowledgement recorded in confirmed_provider_origins before the
  // write may proceed.
  const originConfirmation = await confirmNewProviderBaseUrls(newSettings);
  if (originConfirmation === 'cancelled') {
    return { success: false, error: 'provider_origin_confirmation_cancelled' };
  }

  // Delta write (PBI 2026-09-17-17): only the extracted form keys enter the
  // payload — merging the full currentSettings snapshot here would revert
  // unrelated keys a concurrent writer changed. setAll already merges the
  // delta over freshly-read storage under the write lock. A coalesced CAS
  // conflict is surfaced to the caller instead of reporting a silent success
  // on a base the form did not show (PBI 2026-10-18-12, Scenario 5).
  let conflictCoalesced = false;
  await saveSettingsAndRefreshDomainFilterCache(newSettings, {
    onConflictCoalesced: () => {
      conflictCoalesced = true;
    },
  });

  // Consume the reset markers only after the write landed: a failed save
  // keeps the intent on the inputs so the next Save retries it (PBI 2026-12-02-04).
  clearModelResetMarkers();

  options.onSuccess?.();

  return { success: true, conflictCoalesced };
}
