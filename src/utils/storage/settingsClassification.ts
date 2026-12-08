// @layer 1 — Infrastructure (depends on Layer 0/1 data modules only)
/**
 * storage/settingsClassification.ts
 * SSOT for settings-key classification (PBI 2026-12-05-06).
 *
 * Adding a settings key: classify it HERE, once. Everything below derives
 * from this file, so a missed classification surfaces as a Red test instead
 * of a user-facing incident (a current-format backup rejected on import, or
 * a key silently missing from encrypted-backup restore):
 *
 * - REQUIRED_EXPORT_KEYS  -> consumed by getExportValidationError
 *   (settingsExportImport.ts) for current-format (1.1.0) key validation.
 * - ADDITIVE_EXPORT_KEYS  -> consumed by the API-key presence check in
 *   getExportValidationError: an additive key may be absent even when the
 *   payload claims to include keys.
 * - NON_RESTORABLE_SETTINGS_KEYS -> the intentional half of the restore
 *   coverage pin (restorableSettings-coverage.test.ts): a non-sensitive
 *   DEFAULT_SETTINGS key must sit in the restore spec table
 *   (restorableSettings.ts) or in this exclusion list, never in both and
 *   never in neither.
 *
 * The four faces, per DEFAULT_SETTINGS key:
 *
 * - 'required'      Exported; a current-format backup missing it is rejected
 *                   (missing_required_key). This is the DEFAULT for every
 *                   DEFAULT_SETTINGS key with no tag below, so a new key
 *                   without a conscious classification decision fails closed.
 * - 'additive'      Exported, but absence is tolerated: setAll merges over
 *                   current settings and the read path supplies defaults, so
 *                   older 1.1.0 backups that predate the key stay importable.
 * - 'sensitive'     API keys / tokens (the API_KEY_FIELD_NAMES SSOT, imported
 *                   - not restated - from apiKeyFields.ts). Stripped from
 *                   every export; never restorable.
 * - 'device-local'  The consent record (the CONSENT_RECORD_KEYS SSOT,
 *                   imported from settingsMigrationState.ts). Stripped from
 *                   every export: consent belongs to the device that gave it
 *                   (PBI 2026-10-19-12).
 * - 非復元 (non-restorable) is the restore face, orthogonal to the export
 *   faces above; it is recorded in NON_RESTORABLE_SETTINGS_KEYS below.
 *
 * New keys default to 'required' (the historical derivation). Tagging a NEW
 * key 'additive' is the documented escape hatch for keys older backups may
 * lack. The classification of EXISTING keys is frozen by
 * settingsClassification.test.ts (分類凍結 pin): changing any face for an
 * existing key changes export validation behavior and must be a conscious,
 * reviewed decision - never drift.
 */

import { API_KEY_FIELD_NAMES } from './apiKeyFields.js';
import { CONSENT_RECORD_KEYS } from './settingsMigrationState.js';
import { DEFAULT_SETTINGS } from './defaults.js';
import { StorageKeys } from './types.js';

/**
 * Keys whose absence a current-format (1.1.0) export payload tolerates.
 * Renamed from ADDITIVE_OPENAI_EXPORT_KEYS (PBI 2026-12-05-06): the set is
 * not OpenAI-specific - OBSIDIAN_DAILY_FILENAME rides in it too - and this
 * file is where the additive tag now lives.
 *
 * Membership is frozen by settingsClassification.test.ts. Every member is a
 * DEFAULT_SETTINGS key; two of the three predate PBI 2026-12-03-02, which
 * made missing keys in older 1.1.0 backups importable again.
 */
export const ADDITIVE_EXPORT_KEYS: ReadonlySet<string> = new Set<string>([
  StorageKeys.OPENAI_OFFICIAL_MODEL,
  // Sensitive AND additive (the one documented overlap): never exported, but
  // a payload that claims to include keys may still lack it, so the API-key
  // presence check skips it (getExportValidationError).
  StorageKeys.OPENAI_OFFICIAL_API_KEY,
  // PBI 2026-12-03-02: absent from earlier 1.1.0 backups (empty = default
  // filename), so keep those backups importable, same policy as the fields
  // above.
  StorageKeys.OBSIDIAN_DAILY_FILENAME,
  // PBI 2026-12-09-03: per-period AI-failure attempt counters. Runtime state
  // that older 1.1.0 backups cannot carry; absence means "no attempts yet",
  // so those backups stay importable under the same policy.
  StorageKeys.REVIEW_SUMMARY_AI_RETRY_WEEK,
  StorageKeys.REVIEW_SUMMARY_AI_RETRY_MONTH,
]);

/**
 * The sensitive face: API keys and tokens. Derived from the API-key SSOT
 * (API_KEY_FIELD_NAMES in apiKeyFields.ts - the dependency-free literal
 * table) so the classification cannot drift from what export sanitizing,
 * migration and log masking treat as sensitive. Never restated here.
 */
export const SENSITIVE_SETTINGS_KEYS: ReadonlySet<string> = new Set<string>(
  API_KEY_FIELD_NAMES
);

/**
 * The device-local consent face: derived from the consent SSOT
 * (CONSENT_RECORD_KEYS in settingsMigrationState.ts) for the same
 * no-restatement reason. These keys are stripped from every export payload
 * and are never required of an importer.
 */
export const DEVICE_LOCAL_SETTINGS_KEYS: ReadonlySet<string> = new Set<string>(
  CONSENT_RECORD_KEYS
);

/** The four export faces a DEFAULT_SETTINGS key can carry. */
export type SettingsExportClassification =
  | 'required'
  | 'additive'
  | 'sensitive'
  | 'device-local';

/**
 * Classify a settings key for the export/validation face. Precedence:
 * sensitive > device-local > additive > required. Keys not tagged below
 * (and unknown keys) classify as 'required' - the historical default that
 * makes a new DEFAULT_SETTINGS key fail closed until someone decides
 * otherwise.
 *
 * Note: classifySettingsExportKey(OPENAI_OFFICIAL_API_KEY) is 'sensitive',
 * not 'additive', even though the key sits in ADDITIVE_EXPORT_KEYS. The
 * additive tag for that key only matters inside the API-key presence check,
 * which consumes ADDITIVE_EXPORT_KEYS directly.
 */
export function classifySettingsExportKey(key: string): SettingsExportClassification {
  if (SENSITIVE_SETTINGS_KEYS.has(key)) return 'sensitive';
  if (DEVICE_LOCAL_SETTINGS_KEYS.has(key)) return 'device-local';
  if (ADDITIVE_EXPORT_KEYS.has(key)) return 'additive';
  return 'required';
}

/**
 * Settings keys that must be present for a current-format export payload to
 * validate. Derived from the canonical defaults minus the sensitive,
 * device-local and additive faces so the validator's key set can never drift
 * from the classification above (previously three parallel filters lived in
 * settingsExportImport.ts and drifted via hand-maintained lists).
 *
 * Device-local consent keys are excluded for the same reason they are excluded
 * from the payload (PBI 2026-10-19-12): a key the exporter never writes cannot be
 * required of an importer. Without this filter the exporter would produce files
 * its own validator rejects (`missing_required_key`). Files written by older
 * releases still carry these keys, which is fine - the check is a lower bound.
 *
 * Exported for the classification freeze pin (settingsClassification.test.ts);
 * the only runtime consumer is getExportValidationError.
 */
export const REQUIRED_EXPORT_KEYS: readonly string[] = Object.keys(DEFAULT_SETTINGS).filter(
  (key) => classifySettingsExportKey(key) === 'required'
);

/**
 * The restore face's intentional exclusions (PBI 2026-12-05-06): DEFAULT_SETTINGS
 * keys that are deliberately NOT restorable from encrypted backups. Together with
 * the restore spec table in restorableSettings.ts this list must cover every
 * non-sensitive DEFAULT_SETTINGS key exactly once - the coverage pin
 * (restorableSettings-coverage.test.ts) fails when a key lands in neither list,
 * so a new non-sensitive key cannot silently vanish from backup restore.
 *
 * Membership is a faithful snapshot of pre-PBI behavior: every entry below was
 * already absent from the restore spec table. Making any of them restorable is
 * a behavior change and needs its own PBI (several are user-facing settings
 * that could plausibly be promoted later).
 *
 * Sensitive keys (API keys) are never listed here: they are excluded from
 * restore by the sensitive rule itself (see the pin test), not by enumeration.
 */
export const NON_RESTORABLE_SETTINGS_KEYS: ReadonlySet<string> = new Set<string>([
  // Device-local consent record (the CONSENT_RECORD_KEYS unit). Restoring it
  // from a backup would grant consent on the target device (PBI 2026-10-19-12).
  StorageKeys.PRIVACY_CONSENT,
  StorageKeys.PRIVACY_CONSENT_VERSION,
  StorageKeys.PRIVACY_CONSENT_DENIED_COUNT,
  StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME,

  // Tranco list state, including device-local consent
  // (trancoConsentManager.ts reads these straight from storage).
  StorageKeys.TRANCO_VERSION,
  StorageKeys.TRANCO_DOMAINS,
  StorageKeys.TRANCO_CONSENT_GRANTED,
  StorageKeys.TRANCO_CONSENT_DENIED_REASON,
  StorageKeys.TRANCO_CONSENT_DENIED_TIMESTAMP,

  // Master-password posture: a security choice of THIS device. Restoring it
  // would change how another device encrypts without the user deciding there.
  StorageKeys.MP_PROTECTION_ENABLED,
  StorageKeys.MP_ENCRYPT_API_KEYS,
  StorageKeys.MP_ENCRYPT_ON_EXPORT,
  StorageKeys.MP_REQUIRE_ON_IMPORT,

  // Device-validated URL state: allowed_urls is paired with its hash and
  // re-derived on this device, not carried across.
  StorageKeys.ALLOWED_URLS,
  StorageKeys.ALLOWED_URLS_HASH,

  // Usage counters / rate-limit windows: device-local telemetry bookkeeping.
  StorageKeys.AI_USAGE_MONTH,
  StorageKeys.AI_USAGE_TOKENS_SENT,
  StorageKeys.AI_USAGE_TOKENS_RECEIVED,
  StorageKeys.AI_USAGE_REQUEST_COUNT,
  StorageKeys.AI_RATE_LIMIT_WINDOW_START,
  StorageKeys.AI_RATE_LIMIT_COUNT,
  StorageKeys.AI_RATE_LIMIT_MAX,
  StorageKeys.MAX_MONTHLY_TOKENS,

  // Storage-migration bookkeeping: replaying a migration state from another
  // device would corrupt this device's migration ledger.
  StorageKeys.OPFS_MIGRATION_V2_DONE,
  StorageKeys.OPFS_MIGRATION_V2_LAST_ATTEMPTED_AT,
  StorageKeys.OPFS_MIGRATION_V2_COMPLETED_AT,
  StorageKeys.OPFS_MIGRATION_V2_RECORD_COUNT,
  StorageKeys.IDB_MIGRATION_V2_DONE,
  StorageKeys.LEGACY_DUAL_WRITE_ENABLED,

  // Derived caches and artifacts, recomputed locally.
  StorageKeys.DOMAIN_FILTER_CACHE,
  StorageKeys.DOMAIN_FILTER_CACHE_TIMESTAMP,
  StorageKeys.MARKDOWN_EXPORT_TEMPLATES,
  StorageKeys.CLEANSING_FEEDBACK_QUEUE,
  StorageKeys.DENIED_DOMAINS,
  StorageKeys.AI_DOMAIN_POLICY,
  StorageKeys.MEDIA_THRESHOLDS,
  StorageKeys.SAVED_COLLECTIONS,
  StorageKeys.AUTO_TAG_RULES,
  StorageKeys.AUTO_TAG_APPLICATIONS,

  // Onboarding / first-run UI state.
  StorageKeys.ONBOARDING_DISMISSED,
  StorageKeys.ONBOARDING_WIZARD_COMPLETED,
  StorageKeys.ONBOARDING_WIZARD_TYPE,

  // AI runtime parameters not yet covered by the restore spec table. These
  // are user-facing settings; promoting any of them to restorable is a
  // deliberate behavior change and needs its own PBI.
  StorageKeys.OBSIDIAN_HOST,
  StorageKeys.GEMINI_API_VERSION,
  StorageKeys.AI_PROVIDER_LAYOUT,
  StorageKeys.AI_PROVIDER_BREAKER_ENABLED,
  StorageKeys.DOMAIN_SUBDOMAIN_MATCHING,
  StorageKeys.OPENAI_CONTENT_CHARS,
  StorageKeys.GEMINI_CONTENT_CHARS,
  StorageKeys.SKIP_AI_RATE_LIMIT_MAX,
  StorageKeys.SKIP_AI_RATE_LIMIT_WINDOW_MS,
  StorageKeys.AI_SUMMARY_CLEANSING_FALLBACK_RATIO,
  StorageKeys.AI_SUMMARY_CLEANSING_FALLBACK_MIN_BYTES,
  StorageKeys.AI_SUMMARY_CLEANSING_FALLBACK_MIN_CHARS,
  StorageKeys.EXTRACTION_GUARD_CANDIDATE_ENABLED,
  StorageKeys.EXTRACTION_GUARD_CONTENT_CLEANSE_ENABLED,
  StorageKeys.CLEANSING_PRESET,
  StorageKeys.DOMAIN_CLEANSING_OVERRIDES,
  StorageKeys.ALLOW_ALL_URLS_OPT_IN,
  StorageKeys.WHITELIST_EXTRACTION_ENABLED,
  StorageKeys.LOCAL_MARKDOWN_EXPORT_TIMING,
  StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_WEEK,
  StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_MONTH,
  // PBI 2026-12-09-03: per-period AI-failure attempt counters. Device-local
  // runtime state like the completion markers above: never restored onto
  // another device, and additive on the export face (older 1.1.0 backups that
  // predate the keys stay importable).
  StorageKeys.REVIEW_SUMMARY_AI_RETRY_WEEK,
  StorageKeys.REVIEW_SUMMARY_AI_RETRY_MONTH,
  StorageKeys.CLEANSING_OFFSCREEN_ENABLED,

  // Gist target identifier (the token itself is sensitive, not listed here).
  StorageKeys.GIST_ID,
]);
