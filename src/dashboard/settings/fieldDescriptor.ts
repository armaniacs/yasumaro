/**
 * fieldDescriptor.ts
 * General-settings field descriptor table — single source of truth for the
 * read→validate→error-display wiring of dashboard settings fields.
 *
 * Each row maps a StorageKey to its DOM element/error IDs plus pure
 * value-level parse/validate functions. DOM glue (fieldValidation.ts)
 * drives blur validation and save-time validation from this table, and the save
 * pipeline (settingsPipeline.ts) projects its error-clearing pairs from it, so
 * adding a field is one row here with no edits there. Persistence (save) is
 * not owned by this table: the save SSOT is utils/settingsSchemas.ts
 * (GENERAL_SETTINGS_SCHEMA).
 *
 * `validate` delegates to existing SSOTs only (aiLimits /
 * obsidianConfigValidator / dailyNotePathBuilder / urlWhitelist) and holds no
 * independent range
 * literals except where no utils SSOT exists yet (min visit duration, min
 * scroll depth, gemini API version) — for those, this table IS the single
 * owner and fieldValidation.ts must not repeat the literals.
 */

import { StorageKeys } from '../../utils/storage/types.js';
import type { StorageKeys as StorageKeysType } from '../../utils/storage/types.js';
import { validateMaxTokens as clampMaxTokens } from '../../utils/aiLimits.js';
import { getUnsafePathReason, getUnsafeFilenameReason } from '../../utils/dailyNotePathBuilder.js';
import { isSafeExportDir } from '../../utils/pathSanitizer.js';
import {
  validateObsidianProtocol,
  validateObsidianPort,
  validateObsidianHost,
} from '../../utils/obsidianConfigValidator.js';

type StorageKey = (typeof StorageKeysType)[keyof typeof StorageKeysType];

/** Optional context for validators whose decision depends on other state. */
export interface ValidationContext {
  /** Active AI provider id (e.g. 'gemini'). Selects the provider-specific cap. */
  providerId?: string;
}

/**
 * One settings field. `validate` returns an i18n error key on failure, null
 * when the value is valid.
 */
export interface FieldDescriptor<T = unknown> {
  readonly storageKey: StorageKey;
  readonly elementId: string;
  readonly errorId: string;
  /**
   * Optional scope for container-scoped DOM resolution. When set,
   * fieldValidation resolves the row's input/error elements via
   * `container.querySelector` first and falls back to the document,
   * so a duplicated id in another panel can never steal the lookup.
   */
  readonly container?: ParentNode | null;
  readonly parse: (raw: string) => T;
  /**
   * Method-declared on purpose (PBI 2026-12-03-15): method parameters are
   * checked bivariantly, so a FieldDescriptor<string> stays assignable to
   * FieldDescriptor<unknown> — the parameter type the DOM glue in
   * fieldValidation.ts accepts. As a property arrow, strictFunctionTypes
   * would reject the union row type (GeneralSettingDescriptor) at every
   * consumer. The row contract (validate's parameter matches parse's output)
   * is enforced where the rows are declared.
   */
  validate(value: T, ctx?: ValidationContext): string | null;
  /**
   * English text shown when the error key is untranslated. Absent means the key
   * resolves through getMessage, which returns '' — the dashboard display
   * contract, so the fallback is opt-in per row and only rows that had one
   * before this table carried it.
   */
  readonly errorFallback?: string;
}

/**
 * Row type of the descriptor table (PBI 2026-12-03-15): every row is either a
 * string-valued or a number-valued field, so validate's parameter is pinned to
 * the row's own parse output. A mismatched `value as string` / `value as
 * number` cast is a compile error instead of a silent runtime assumption.
 */
export type GeneralSettingDescriptor = FieldDescriptor<string> | FieldDescriptor<number>;

// ---------------------------------------------------------------------------
// Value-level validators (pure, no DOM). DOM validators in fieldValidation.ts
// delegate here; the range/regex literals below must not be repeated there.
// ---------------------------------------------------------------------------

/**
 * Protocol decision delegates to validateObsidianProtocol. An empty field is
 * rejected here (the options form requires an explicit http/https choice)
 * even though the SW-side validator falls back to 'https' for empty input.
 */
export function validateProtocolValue(raw: string): string | null {
  const v = raw.trim().toLowerCase();
  if (v === '') return 'errorProtocol';
  try {
    validateObsidianProtocol(v);
  } catch {
    return 'errorProtocol';
  }
  return null;
}

/** Port decision delegates to validateObsidianPort (single ownership). */
export function validatePortValue(raw: string): string | null {
  try {
    validateObsidianPort(raw.trim());
  } catch {
    return 'errorPort';
  }
  return null;
}

/** Host decision delegates to validateObsidianHost (single ownership). */
export function validateObsidianHostValue(raw: string): string | null {
  try {
    validateObsidianHost(raw);
  } catch {
    return 'obsidianHostError';
  }
  return null;
}

/**
 * Single owner of the min-visit-duration floor. Both the Initial Setup panel
 * and the recording-conditions panel call this validator, so the `< 1`
 * rejection is consistent whichever screen saves.
 */
export function validateMinVisitDurationValue(v: number): string | null {
  if (isNaN(v) || v < 1) return 'errorDuration';
  return null;
}

/**
 * Single owner of the 0-100 scroll-depth range. Same situation as
 * validateMinVisitDurationValue: no utils SSOT yet, table holds it once.
 */
export function validateMinScrollDepthValue(v: number): string | null {
  if (isNaN(v) || v < 0 || v > 100) return 'errorScrollDepth';
  return null;
}

/**
 * Token-range decision delegates to aiLimits.validateMaxTokens as the single
 * decision: a value is valid iff clamping leaves it unchanged. NaN never
 * survives clamping (it becomes the 1000 default), so it is invalid.
 * Provider-specific caps (e.g. gemini 8192) fall out of the clamp — an empty
 * providerId falls back to GLOBAL_MAX_TOKENS, matching the legacy 10..16000.
 */
export function validateMaxTokensValue(v: number, providerId = ''): string | null {
  if (isNaN(v) || !Number.isFinite(v)) return 'error_max_tokens_range';
  if (clampMaxTokens(v, providerId) !== v) return 'error_max_tokens_range';
  return null;
}

/**
 * Single owner of the gemini-api-version shape. Empty means "use the provider
 * default" (GeminiProvider._getApiVersion falls back the same way), so it is
 * valid. The provider keeps its own copy of the pattern (out of scope), but
 * all dashboard-side checks go through this function.
 */
const GEMINI_API_VERSION_PATTERN = /^(v\d+([a-z]+)?)?$/;
export function validateGeminiApiVersionValue(raw: string): string | null {
  if (!GEMINI_API_VERSION_PATTERN.test(raw.trim())) return 'geminiApiVersionError';
  return null;
}

/**
 * Daily-note-path decision delegates to the runtime sanitizer's predicate
 * (dailyNotePathBuilder.getUnsafePathReason): save-time validation and the
 * record-time sanitizer share one judgment, so a value that saves can never
 * fail at recording time (PBI 2026-12-03-01). No path literals live here.
 */
export function validateDailyPathValue(raw: string): string | null {
  return getUnsafePathReason(raw) !== null ? 'dailyPathError' : null;
}

/**
 * Daily-note-filename decision delegates to the resolver's predicate
 * (dailyNotePathBuilder.getUnsafeFilenameReason): 1-segment enforcement plus
 * the same path predicate the record-time resolver applies, so a value that
 * saves can never throw at recording time (PBI 2026-12-03-02). Empty stays
 * valid — it selects the default YYYY-MM-DD.md filename.
 */
export function validateDailyFilenameValue(raw: string): string | null {
  return getUnsafeFilenameReason(raw) !== null ? 'dailyFilenameError' : null;
}

/**
 * Export-folder decision delegates to the runtime fallback predicate
 * (pathSanitizer.isSafeExportDir, PBI 2026-12-04-01): save-time validation and
 * the export-time choke point (resolveSafeExportDir) share the same
 * sanitizePathSegment judgment, so a value that saves can never be silently
 * redirected to the default folder at export time. Empty stays valid — it
 * selects the default Yasumaro folder. A leading slash stays valid too: the
 * sanitizer strips it and the stripped name has always been the effective
 * export folder.
 */
export function validateExportPathValue(raw: string): string | null {
  return isSafeExportDir(raw) ? null : 'exportPathError';
}

// ---------------------------------------------------------------------------
// Descriptor table. elementId/errorId must stay identical to the DOM ids in
// entrypoints/options/index.html. Row order carries no contract: consumers
// resolve rows by elementId (getDescriptorByElementId), never by position.
// ---------------------------------------------------------------------------

export const GENERAL_SETTINGS_FIELDS: ReadonlyArray<GeneralSettingDescriptor> = [
  {
    storageKey: StorageKeys.OBSIDIAN_PROTOCOL,
    elementId: 'protocol',
    errorId: 'protocolError',
    parse: (raw: string) => raw.trim().toLowerCase(),
    validate: validateProtocolValue,
  },
  {
    storageKey: StorageKeys.OBSIDIAN_PORT,
    elementId: 'port',
    errorId: 'portError',
    parse: (raw: string) => raw.trim(),
    validate: validatePortValue,
  },
  {
    storageKey: StorageKeys.OBSIDIAN_HOST,
    elementId: 'obsidianHost',
    errorId: 'obsidianHostError',
    parse: (raw: string) => raw,
    // Compound scheme+host+port decision: kept as a function reference because
    // the SSOT validator owns the whole endpoint shape, not a bare hostname.
    validate: validateObsidianHostValue,
    errorFallback: 'Obsidian host contains invalid characters.',
  },
  {
    storageKey: StorageKeys.GEMINI_API_VERSION,
    elementId: 'geminiApiVersion',
    errorId: 'geminiApiVersionError',
    parse: (raw: string) => raw,
    validate: validateGeminiApiVersionValue,
    errorFallback: 'Gemini API version must be like v1 or v1beta.',
  },
  {
    storageKey: StorageKeys.MIN_VISIT_DURATION,
    elementId: 'minVisitDuration',
    errorId: 'minVisitDurationError',
    parse: (raw: string) => parseInt(raw, 10),
    validate: validateMinVisitDurationValue,
  },
  {
    storageKey: StorageKeys.MIN_SCROLL_DEPTH,
    elementId: 'minScrollDepth',
    errorId: 'minScrollDepthError',
    parse: (raw: string) => parseInt(raw, 10),
    validate: validateMinScrollDepthValue,
  },
  {
    storageKey: StorageKeys.MAX_TOKENS_PER_PROMPT,
    elementId: 'maxTokensPerPrompt',
    errorId: 'maxTokensError',
    parse: (raw: string) => parseInt(raw, 10),
    // Cross-field: the provider-specific cap arrives through ctx, so the row
    // hands every caller (blur and save-time) the same decision function.
    validate: (value: number, ctx?: ValidationContext) => validateMaxTokensValue(value, ctx?.providerId ?? ''),
  },
  {
    storageKey: StorageKeys.OBSIDIAN_DAILY_PATH,
    elementId: 'dailyPath',
    errorId: 'dailyPathError',
    parse: (raw: string) => raw,
    // SSOT delegation: the same predicate the record-time sanitizer applies
    // (including its percent-decoded forms). Empty stays valid — it selects
    // the default YYYY-MM-DD filename.
    validate: validateDailyPathValue,
  },
  {
    storageKey: StorageKeys.OBSIDIAN_DAILY_FILENAME,
    elementId: 'dailyFilename',
    errorId: 'dailyFilenameError',
    parse: (raw: string) => raw,
    // SSOT delegation: 1-segment enforcement plus the same predicate the
    // record-time filename resolver applies (PBI 2026-12-03-02).
    validate: validateDailyFilenameValue,
  },
  {
    storageKey: StorageKeys.LOCAL_MARKDOWN_EXPORT_PATH,
    elementId: 'localMarkdownExportPath',
    errorId: 'localMarkdownExportPathError',
    parse: (raw: string) => raw,
    // SSOT delegation: the same sanitizePathSegment judgment the export-time
    // fallback (resolveSafeExportDir) applies, so a saved value can never be
    // silently redirected to the default folder (PBI 2026-12-04-01).
    validate: validateExportPathValue,
  },
];

/** Look up a descriptor by DOM element id. */
export function getDescriptorByElementId(elementId: string): GeneralSettingDescriptor | undefined {
  return GENERAL_SETTINGS_FIELDS.find((d) => d.elementId === elementId);
}
