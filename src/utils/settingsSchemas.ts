/**
 * settingsSchemas.ts
 * Shared SettingsSchema instances — single source of truth for
 * data-storage-key bindings. Both dashboard (options.html) and popup
 * (popup.html) import from here so they share the same schema.
 *
 * PBI#05: popup.html and options.html share the same schema — a typo in
 * data-storage-key is now a compile-time error (StorageKeys constant).
 *
 * Adding a new setting does NOT stop at this file. An earlier comment here
 * claimed it did; the real touch points as of 2026-12-05 (PBI 2026-12-05-06):
 *   1.  storage/types.ts                  - StorageKeys constant + Settings type
 *   2.  storage/defaults.ts               - DEFAULT_SETTINGS entry
 *   3.  storage/settingsClassification.ts - classification tag (required /
 *       additive / sensitive / non-restorable) driving export validation and
 *       the restore coverage pin
 *   4.  storage/restorableSettings.ts     - restore spec table (skip only when
 *       classified non-restorable in 3)
 *   5.  settingsSchemas.ts                - this schema binding
 *   6.  settingsExportImport.ts           - export/import path
 *   7.  dashboard/settings/fieldDescriptor.ts - dashboard field descriptors
 *   8.  dashboard/encryptedBackupService.ts   - encrypted backup restore path
 *   9.  entrypoints/options/index.html    - data-storage-key attributes
 *   10. _locales/*                        - i18n labels for the setting UI
 *   11. dashboard/panels/diagnostic/DiagnosticsCollector.ts - diagnostics output
 */

import { StorageKeys } from './storage/types.js';
import type { SettingsSchema } from './settingsFormBinding.js';

/**
 * General settings — the 7 fields whose validation was previously
 * hardcoded in settingsPipeline.ts, plus the remaining fields that use
 * data-storage-key for load/extract.
 *
 * This schema is used by:
 * - dashboard/generalSettingsPanel.ts (via loadSettingsToInputs)
 * - dashboard/settingsPipeline.ts (via ValidationSchema, derived from same keys)
 * - popup/popup.ts (settings load/extract, if it opts into schema mode)
 */
export const GENERAL_SETTINGS_SCHEMA: SettingsSchema = [
  { key: StorageKeys.OBSIDIAN_ENABLED, type: 'checkbox' },
  { key: StorageKeys.OBSIDIAN_API_KEY, type: 'password' },
  { key: StorageKeys.OBSIDIAN_PROTOCOL, type: 'text' },
  { key: StorageKeys.OBSIDIAN_PORT, type: 'number' },
  { key: StorageKeys.OBSIDIAN_HOST, type: 'text' },
  { key: StorageKeys.OBSIDIAN_DAILY_PATH, type: 'text' },
  { key: StorageKeys.OBSIDIAN_DAILY_FILENAME, type: 'text' },
  { key: StorageKeys.GEMINI_API_KEY, type: 'password' },
  { key: StorageKeys.GEMINI_MODEL, type: 'text' },
  { key: StorageKeys.GEMINI_API_VERSION, type: 'text' },
  { key: StorageKeys.OPENAI_OFFICIAL_API_KEY, type: 'password' },
  { key: StorageKeys.OPENAI_OFFICIAL_MODEL, type: 'text' },
  { key: StorageKeys.OPENAI_BASE_URL, type: 'text' },
  { key: StorageKeys.OPENAI_API_KEY, type: 'password' },
  { key: StorageKeys.OPENAI_MODEL, type: 'text' },
  { key: StorageKeys.OPENAI_2_BASE_URL, type: 'text' },
  { key: StorageKeys.OPENAI_2_API_KEY, type: 'password' },
  { key: StorageKeys.OPENAI_2_MODEL, type: 'text' },
  { key: StorageKeys.LM_STUDIO_BASE_URL, type: 'text' },
  { key: StorageKeys.LM_STUDIO_MODEL, type: 'text' },
  { key: StorageKeys.OLLAMA_BASE_URL, type: 'text' },
  { key: StorageKeys.OLLAMA_MODEL, type: 'text' },
  { key: StorageKeys.PROVIDER_BASE_URL, type: 'text' },
  { key: StorageKeys.PROVIDER_API_KEY, type: 'password' },
  { key: StorageKeys.PROVIDER_MODEL, type: 'text' },
  { key: StorageKeys.MIN_VISIT_DURATION, type: 'number' },
  { key: StorageKeys.MIN_SCROLL_DEPTH, type: 'number' },
  { key: StorageKeys.MAX_TOKENS_PER_PROMPT, type: 'number' },
  { key: StorageKeys.AI_PROVIDER, type: 'select' },
  { key: StorageKeys.AI_PROVIDER_LAYOUT, type: 'select' },
  { key: StorageKeys.AI_PROVIDER_BREAKER_ENABLED, type: 'checkbox' },
  { key: StorageKeys.SQLITE_RETENTION_DAYS, type: 'select' },
  { key: StorageKeys.SQLITE_MAX_RECORDS, type: 'select' },
  { key: StorageKeys.CONTENT_RETENTION_DAYS, type: 'select' },
  { key: StorageKeys.CONTENT_MAX_RECORDS, type: 'select' },
  { key: StorageKeys.CONTENT_STORAGE_ENABLED, type: 'checkbox' },
  { key: StorageKeys.LOCAL_MARKDOWN_EXPORT_ENABLED, type: 'checkbox' },
  { key: StorageKeys.LOCAL_MARKDOWN_EXPORT_PATH, type: 'text' },
  { key: StorageKeys.REVIEW_SUMMARY_ENABLED, type: 'checkbox' },
];
