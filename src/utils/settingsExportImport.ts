/**
 * settingsExportImport.ts
 * Settings export and import functionality
 */

import type { HmacSigner } from './crypto/hmacSigner.js';
import { exportHmacSigner } from './storage/encryptionSession.js';
import { settingsRepository } from './storage/SettingsRepository.js';
import { API_KEY_FIELDS, CONSENT_RECORD_KEYS } from './storage/settingsMigration.js';
import { Settings, StorageKeys, isPrivacyMode } from './storage/types.js';
// Classification SSOT (PBI 2026-12-05-06): the required / additive / sensitive /
// device-local tags and the REQUIRED_EXPORT_KEYS derivation live in
// storage/settingsClassification.ts. This module only consumes them, so a new
// settings key is classified in one place and export validation follows.
import {
  ADDITIVE_EXPORT_KEYS,
  REQUIRED_EXPORT_KEYS,
} from './storage/settingsClassification.js';
import {
  sealEncryptedExport,
  openEncryptedExport,
} from './crypto/encryptedExportCodec.js';
// Compatibility re-export: the version stamps live in the codec (PBI
// 2026-10-16-06). Existing importers keep working without touching numbers.
export {
  ENCRYPTED_EXPORT_VERSION,
  LEGACY_ENCRYPTED_EXPORT_VERSION,
} from './crypto/encryptedExportCodec.js';
import { ErrorCode } from './logger/types.js';
import { logError, logInfo, logWarn } from './logger/api.js';
import { errorMessage } from './errorUtils.js';
import { getUnsafeFilenameReason, getUnsafePathReason } from './dailyNotePathBuilder.js';
import { isSafeExportDir } from './pathSanitizer.js';
import { downloadJsonFile, timestampedExportFilename } from './exportDownload.js';
import { DEFAULT_IMPORT_SIZE_CAP_BYTES } from './importPipeline.js';
// NOTE (PBI 2026-10-16-01): only the size-cap constant is shared with
// importPipeline.ts. The settings flows do NOT run through runImportPipeline —
// the encrypted flow needs decrypt between authenticate and validate, which
// the four-stage pipeline has no stage for (see importPipeline.ts header).

/** Current export format version (plaintext settings) */
export const EXPORT_VERSION = '1.1.0';

/**
 * Version written before SSOT-derived key validation (PBI 04). Payloads with
 * this version predate many DEFAULT_SETTINGS keys, so they validate against
 * the frozen legacy contract instead of the full derived key set.
 */
export const LEGACY_EXPORT_VERSION = '1.0.0';

export interface SettingsExportData {
  version: string;
  exportedAt: string;
  settings: Settings;
  apiKeyExcluded: boolean;
  signature?: string;
}

// 【マスターパスワード暗号化形式】 — SSOT iterations, version:2 ciphertext-HMAC
export interface EncryptedExportData {
  encrypted: true;
  version: string;
  exportedAt: string;
  ciphertext: string;
  iv: string;
  hmac: string;
  salt: string;
  iterations?: number;
}

export type ExportFileData = SettingsExportData | EncryptedExportData;

/**
 * Return a fresh settings object without `keys` (PBI 2026-12-03-14). Single
 * owner of the key-removal loop the three strip functions below previously
 * hand-wrote: the input object is never mutated and the result is a new
 * object, so callers can strip without aliasing surprises.
 */
function omitKeys(settings: Settings, keys: readonly string[]): Settings {
  const omitted: Record<string, unknown> = { ...settings };
  for (const key of keys) {
    delete omitted[key];
  }
  return omitted as Settings;
}

/**
 * Strip device-local security state from a settings blob. Confirmations
 * travel with neither exports nor imports: a grant recorded on one device
 * must not silently authorize origins elsewhere, and an import payload must
 * not be able to smuggle authorizations back in.
 */
function stripDeviceLocalSecurityState(settings: Settings): Settings {
  return omitKeys(settings, [StorageKeys.CONFIRMED_PROVIDER_ORIGINS]);
}

/**
 * The consent record itself (PBI 2026-10-19-12). Consent is an act the data
 * subject performs on *this* device, so a settings file must not carry it: an
 * export would grant consent on the target profile, and a revoked export would
 * withdraw a valid grant there. The key set is the storage-cluster SSOT
 * (CONSENT_RECORD_KEYS in settingsMigrationState.ts, PBI 2026-12-03-18),
 * imported above with API_KEY_FIELDS — this module only consumes it.
 */

/**
 * Keys an import must ignore on top of the consent record: the evidence
 * `migrateLegacyPrivacyConsent` reads to decide "this profile used privacy
 * features before" and auto-grant consent. That judgement belongs to this
 * device's own history, not to a file from another device, so an imported
 * payload must not be able to trigger it.
 *
 * These stay in the export on purpose. They are ordinary configuration (which
 * pipeline runs) and part of the fail-closed required-key contract, so removing
 * them from the file would both break that contract and lose the setting for
 * no security gain — the import-side drop is the defence.
 */
const IMPORT_ONLY_IGNORED_KEYS: readonly string[] = [
  StorageKeys.PRIVACY_MODE,
  StorageKeys.PII_CONFIRMATION_UI,
];

/**
 * Strip the consent record from a settings blob (export side).
 */
function stripDeviceLocalConsentState(settings: Settings): Settings {
  return omitKeys(settings, CONSENT_RECORD_KEYS);
}

/**
 * Strip everything consent-related from an imported blob (import side). Ignoring
 * rather than rejecting keeps old backups usable; the target device keeps its own
 * consent record because `setAll` merges the patch and these keys are absent.
 */
function stripImportedConsentKeys(settings: Settings): Settings {
  return omitKeys(stripDeviceLocalConsentState(settings), IMPORT_ONLY_IGNORED_KEYS);
}

function sanitizeSettingsForExport(settings: Settings): Settings {
  const sanitized = stripDeviceLocalConsentState(stripDeviceLocalSecurityState(settings));

  for (const field of API_KEY_FIELDS) {
    delete sanitized[field];
  }

  return sanitized;
}

/**
 * Minimal repo seam for import post-processing (PBI 2026-10-16-01).
 * Structural (not nominal): a fake `{ getAll, setAll }` satisfies it, so
 * tests verify the import flow without mocking `settingsRepository`.
 */
export interface SettingsImportRepo {
  getAll(): Promise<Settings>;
  setAll(settings: Partial<Settings>): Promise<void>;
}

/** Verifier seam for import authentication (PBI 2026-10-16-01). */
export type ImportHmacVerifier = Pick<HmacSigner, 'verify'>;

export interface FinalizeImportedSettingsOptions {
  apiKeyExcluded: boolean;
  repo?: SettingsImportRepo | undefined;
}

export interface ImportSettingsOptions {
  repo?: SettingsImportRepo | undefined;
  signer?: ImportHmacVerifier;
}

export interface MigrationImportSettingsOptions {
  repo?: SettingsImportRepo | undefined;
}

/**
 * Single owner of import post-processing: merge→strip→save (PBI 2026-10-16-01).
 *
 * Every import path (plaintext `importSettings`, encrypted
 * `importEncryptedSettings`) funnels through here so the order can no longer
 * drift per call site: when keys were excluded, existing API keys are merged
 * back first; then device-local security state is stripped; then the SAME
 * stripped object is both persisted and returned (save/return parity).
 */
export async function finalizeImportedSettings(
  importedSettings: Settings,
  opts: FinalizeImportedSettingsOptions
): Promise<Settings> {
  const repo: SettingsImportRepo = opts.repo ?? settingsRepository;
  const merged = opts.apiKeyExcluded
    ? await mergeWithExistingApiKeys(importedSettings, repo)
    : importedSettings;
  const toSave = stripImportedConsentKeys(stripDeviceLocalSecurityState(merged));
  await repo.setAll(toSave);
  return toSave;
}

/**
 * インポート設定とAPIキーをマージする（APIキー除外時の共通処理）
 */
async function mergeWithExistingApiKeys(
  importedSettings: Settings,
  repo: SettingsImportRepo = settingsRepository
): Promise<Settings> {
  const existingSettings = await repo.getAll();
  const merged: Settings = { ...importedSettings };
  for (const field of API_KEY_FIELDS) {
    (merged as Record<string, unknown>)[field] = existingSettings[field];
  }
  return merged;
}

function isOverImportSizeCap(jsonData: string): boolean {
  return new TextEncoder().encode(jsonData).length > DEFAULT_IMPORT_SIZE_CAP_BYTES;
}

async function logImportSizeCapExceeded(): Promise<void> {
  await logError(
    'Import rejected: file exceeds size cap',
    {},
    ErrorCode.SETTINGS_IMPORT_FAILURE,
    'settingsExportImport.ts'
  );
}

/**
 * Per-entry differences of the three settings import flows. Everything the
 * entries share (size cap, structural validation, finalize, catch →
 * logError + null) lives in `runSettingsImport`; only these vary per entry.
 */
interface SettingsImportFlowHooks {
  /** Outer-catch logError message ('Failed to import ... settings'). */
  readonly failureMessage: string;
  /** logError message when structural validation rejects the payload. */
  readonly invalidStructureMessage: string;
  /**
   * Authentication hook: turns the size-capped raw JSON into the parsed
   * settings payload ready for structural validation, or null when rejected.
   * Rejection logging (missing signature, HMAC, decrypt) belongs to the hook
   * so each flow's error codes stay pinned; a throw propagates to the
   * runner's outer catch.
   */
  readonly authenticate: (
    jsonData: string,
    opts: ImportSettingsOptions | undefined
  ) => Promise<SettingsExportData | null>;
  /** Optional post-finalize step (the migration audit logWarn). */
  readonly afterFinalize?: (
    parsed: SettingsExportData,
    applied: Settings | null
  ) => Promise<void>;
}

/**
 * Private runner shared by the three settings import entries
 * (PBI 2026-12-03-14): size cap → authenticate → structural validation →
 * finalize run here exactly once, so a new defence cannot land on one entry
 * and be silently missed on another. The deliberate non-merge with
 * runImportPipeline (PBI 2026-10-16-01, see the NOTE at the top of this
 * file) is preserved: this runner is internal to settingsExportImport.ts,
 * and the encrypted flow's authenticate hook is what inserts decrypt
 * between authentication and validation — the four-stage pipeline still has
 * no stage for that, so it is not touched.
 */
async function runSettingsImport(
  jsonData: string,
  hooks: SettingsImportFlowHooks,
  opts?: ImportSettingsOptions
): Promise<Settings | null> {
  try {
    // Size cap before any decode/KDF/decrypt/parse work (VULN-034): a forged
    // giant file must not reach amplifying work.
    if (isOverImportSizeCap(jsonData)) {
      await logImportSizeCapExceeded();
      return null;
    }

    const parsed = await hooks.authenticate(jsonData, opts);
    if (parsed === null) {
      return null;
    }

    // 構造検証（拒否理由を記録して fail-closed）
    const validationError = getExportValidationError(parsed);
    if (validationError !== null) {
      await logError(
        hooks.invalidStructureMessage,
        { ...validationError },
        ErrorCode.SETTINGS_IMPORT_FAILURE,
        'settingsExportImport.ts'
      );
      return null;
    }

    const applied = await finalizeParsedImport(parsed, opts);
    if (hooks.afterFinalize !== undefined) {
      await hooks.afterFinalize(parsed, applied);
    }
    return applied;
  } catch (error) {
    await logError(
      hooks.failureMessage,
      { error: errorMessage(error) },
      ErrorCode.SETTINGS_IMPORT_FAILURE,
      'settingsExportImport.ts'
    );
    return null;
  }
}

async function finalizeParsedImport(
  parsed: SettingsExportData,
  opts?: ImportSettingsOptions
): Promise<Settings | null> {
  if (parsed.apiKeyExcluded) {
    await logInfo(
      'Imported settings have API keys excluded. Existing API keys will be preserved.',
      { apiKeyExcluded: true },
      'settingsExportImport.ts'
    );
  }
  // Single finalize call (PBI 2026-12-03-14): the truthy flag is normalized
  // so both branches feed the same finalizeImportedSettings invocation.
  return finalizeImportedSettings(parsed.settings, {
    apiKeyExcluded: parsed.apiKeyExcluded ? true : false,
    repo: opts?.repo,
  });
}

/**
 * Settings-key classification (required / additive / sensitive / device-local)
 * is an SSOT in storage/settingsClassification.ts (PBI 2026-12-05-06): the
 * current-format required set (REQUIRED_EXPORT_KEYS) and the additive
 * tolerance set (ADDITIVE_EXPORT_KEYS, formerly ADDITIVE_OPENAI_EXPORT_KEYS)
 * are derived there, so a new settings key is classified in one place and the
 * validator below follows. Existing classifications are frozen by
 * settingsClassification.test.ts.
 */
/** Daily note path fields judged by the record-time SSOT predicates
 *  (PBI 2026-12-03-01/-02). Shared SSOT for the two import paths:
 *  plaintext export import (getExportValidationError, fail-closed reject)
 *  and the encrypted settings restore (encryptedBackupService, drop key).
 *  These are value-safety predicates, not classification: the two keys'
 *  export faces (obsidian_daily_path = required, obsidian_daily_filename =
 *  additive) live in settingsClassification.ts. */
export const DAILY_NOTE_PATH_JUDGES: ReadonlyArray<readonly [keyof Settings & string, (value: string) => string | null]> = [
  ['obsidian_daily_path', getUnsafePathReason],
  ['obsidian_daily_filename', getUnsafeFilenameReason],
];

/** Judge for the local markdown export folder (PBI 2026-12-04-01): delegates
 *  to the save-time/runtime SSOT predicate (pathSanitizer.isSafeExportDir) so
 *  import, save-time validation, and the export-time fallback share one
 *  judgment. The reason string mirrors the judges-table contract; the
 *  user-facing text lives in the locale key exportPathError. */
const judgeExportDir = (value: string): string | null =>
  isSafeExportDir(value) ? null : 'unsafe export folder name';

/** Local markdown export folder judged by the same SSOT predicate the
 *  export-time fallback applies (PBI 2026-12-04-01). Shared with the
 *  encrypted settings restore the same way DAILY_NOTE_PATH_JUDGES is:
 *  plaintext export import rejects the payload (fail-closed), the encrypted
 *  restore drops the key and keeps the current safe value. */
export const EXPORT_PATH_JUDGES: ReadonlyArray<readonly [keyof Settings & string, (value: string) => string | null]> = [
  ['local_markdown_export_path', judgeExportDir],
];

/**
 * Frozen required-key contract of pre-1.1.0 export files. Never add keys
 * here: it mirrors what old releases actually wrote, and rejecting on keys
 * they could not contain would break imports of legacy exports.
 */
const LEGACY_REQUIRED_EXPORT_KEYS: readonly string[] = [
  'obsidian_protocol', 'obsidian_port',
  'min_visit_duration', 'min_scroll_depth',
  'gemini_model', 'obsidian_daily_path', 'ai_provider',
  'openai_base_url', 'openai_model',
  'openai_2_base_url', 'openai_2_model',
  'domain_whitelist', 'domain_blacklist', 'domain_filter_mode',
  'privacy_mode', 'pii_confirmation_ui', 'pii_sanitize_logs',
  'ublock_rules', 'ublock_sources', 'ublock_format_enabled',
  'simple_format_enabled',
];

/** API key fields the legacy format required when keys were included. */
const LEGACY_API_KEY_FIELDS: readonly string[] = [
  'obsidian_api_key', 'gemini_api_key',
  'openai_api_key', 'openai_2_api_key',
];

async function buildExportData(): Promise<SettingsExportData> {
  const settings = await settingsRepository.getAll();
  return {
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    settings: sanitizeSettingsForExport(settings),
    apiKeyExcluded: true,
  };
}

/**
 * マスターパスワードで暗号化して設定をエクスポート
 * @param {string} masterPassword - マスターパスワード
 * @returns {Promise<{ success: boolean; encryptedData?: EncryptedExportData; error?: string }>}
 */
export async function exportEncryptedSettings(
  masterPassword: string
): Promise<{ success: boolean; encryptedData?: EncryptedExportData; error?: string }> {
  try {
    const exportData = await buildExportData();
    const json = JSON.stringify(exportData, null, 2);

    // Seal (salt, KDF, encrypt, HMAC) is owned by the codec; the settings
    // side passes only the JSON and the password (plus its signer).
    const sealed = await sealEncryptedExport(json, masterPassword, exportHmacSigner);

    const encryptedExportData: EncryptedExportData = {
      encrypted: true,
      version: sealed.version,
      exportedAt: new Date().toISOString(),
      ciphertext: sealed.ciphertext,
      iv: sealed.iv,
      hmac: sealed.hmac,
      salt: sealed.salt,
      iterations: sealed.iterations,
    };

    return { success: true, encryptedData: encryptedExportData };
  } catch (error) {
    return {
      success: false,
      error: errorMessage(error)
    };
  }
}

/**
 * マスターパスワードで復号して設定をインポート
 * @param {string} jsonData - 暗号化されたエクスポートデータのJSON文字列
 * @param {string} masterPassword - マスターパスワード
 * @returns {Promise<Settings|null>}
 */
export async function importEncryptedSettings(
  jsonData: string,
  masterPassword: string,
  opts?: ImportSettingsOptions
): Promise<Settings | null> {
  return runSettingsImport(
    jsonData,
    {
      failureMessage: 'Failed to import encrypted settings',
      invalidStructureMessage: 'Encrypted import rejected: invalid export structure',
      // The decrypt hook is why this flow cannot run through the four-stage
      // runImportPipeline (PBI 2026-10-16-01): decryption must sit between
      // authentication (ciphertext HMAC) and structural validation, and the
      // shared pipeline has no stage for it. The hook is the same insertion
      // point, owned here instead of in importPipeline.ts.
      authenticate: (raw, importOpts) => authenticateEncryptedExport(raw, masterPassword, importOpts),
    },
    opts
  );
}

/**
 * Encrypted-flow authentication hook: envelope check, codec open (ciphertext
 * HMAC, KDF dispatch, legacy plaintext check), and the inner JSON parse.
 * Rejection logging stays here so each flow's error codes remain pinned; a
 * thrown parse error propagates to the runner's outer catch.
 */
async function authenticateEncryptedExport(
  jsonData: string,
  masterPassword: string,
  opts: ImportSettingsOptions | undefined
): Promise<SettingsExportData | null> {
  const encryptedData = JSON.parse(jsonData) as EncryptedExportData;

  // 暗号化されたデータかどうか確認
  if (!encryptedData.encrypted) {
    await logError(
      'Not an encrypted export file',
      {},
      ErrorCode.SETTINGS_IMPORT_FAILURE,
      'settingsExportImport.ts'
    );
    return null;
  }

  // Open (ciphertext HMAC, KDF dispatch, legacy plaintext check) is owned
  // by the codec; the settings side passes only the password and the file
  // envelope (plus its verifier) and maps the outcome to logs.
  const verifier: ImportHmacVerifier = opts?.signer ?? exportHmacSigner;
  let decryptedJson: string;
  try {
    const opened = await openEncryptedExport(masterPassword, encryptedData, verifier);
    if (opened.status === 'rejected') {
      if (opened.reason === 'hmac-mismatch') {
        await logError(
          'HMAC verification failed',
          {},
          ErrorCode.SETTINGS_SIGNATURE_FAILURE,
          'settingsExportImport.ts'
        );
      } else {
        await logError(
          'Decryption failed',
          {},
          ErrorCode.SETTINGS_IMPORT_FAILURE,
          'settingsExportImport.ts'
        );
      }
      return null;
    }
    decryptedJson = opened.decryptedJson;
    if (opened.needsRehash) {
      await logInfo(
        'Decrypted with legacy iterations — re-encrypt recommended',
        { usedIterations: 'legacy' },
        'settingsExportImport.ts'
      );
    }
    if (opened.legacyUnsigned) {
      // Pre-signing exports carry no hmac and cannot be authenticated; they
      // stay importable so existing backups are not orphaned.
      await logWarn(
        'Importing an unsigned legacy encrypted export',
        { version: String(encryptedData.version) },
        undefined,
        'settingsExportImport.ts'
      );
    }
  } catch {
    await logError(
      'Decryption failed',
      {},
      ErrorCode.SETTINGS_IMPORT_FAILURE,
      'settingsExportImport.ts'
    );
    return null;
  }

  // 復号されたJSONを解析してインポート
  return JSON.parse(decryptedJson) as SettingsExportData;
}

/**
 * エクスポートデータが暗号化されているかどうかを判定
 */
export function isEncryptedExport(data: unknown): data is EncryptedExportData {
  const obj = data as { encrypted?: unknown };
  return typeof data === 'object' &&
    data !== null &&
    'encrypted' in obj &&
    obj.encrypted === true;
}

/**
 * Plaintext twin of `isEncryptedExport` for the centralized backup query
 * (PBI 2026-10-24-06). Both file variants belong to the single `settings`
 * shape: the encrypted/plaintext split stays inside this codec seam
 * (NN02 unified open/seal), the query only needs "this file is a settings
 * retire". An encrypted envelope never satisfies this (its `settings` blob
 * is sealed inside `ciphertext`), so the two predicates are disjoint.
 */
export function isPlaintextSettingsPayload(candidate: {
  encrypted?: boolean;
  settings?: object;
  exportedAt?: string;
}): boolean {
  if (candidate.encrypted === true) {
    return false;
  }
  return (
    typeof candidate.settings === 'object' &&
    candidate.settings !== null &&
    typeof candidate.exportedAt === 'string'
  );
}

/**
 * Export all settings to a JSON file
 */
export async function exportSettings(): Promise<void> {
  const exportData = await buildExportData();

  // HMAC署名を計算
  const signature = await exportHmacSigner.sign(JSON.stringify(exportData, null, 2));

  // 署名付きエクスポートデータ
  const signedExportData: SettingsExportData = {
    ...exportData,
    signature,
  };

  const signedJson = JSON.stringify(signedExportData, null, 2);
  // Download side effect lives in the shared UI helper (PBI 2026-12-03-14).
  downloadJsonFile(signedJson, timestampedExportFilename('yasumaro-settings-', '.json'));
}

/**
 * 暗号化エクスポートデータをファイルとして保存
 */
export async function saveEncryptedExportToFile(
  encryptedData: EncryptedExportData
): Promise<void> {
  const json = JSON.stringify(encryptedData, null, 2);
  downloadJsonFile(
    json,
    timestampedExportFilename('yasumaro-settings-', '-encrypted.json')
  );
}

/**
 * Export format versions produced by this codebase. The `version` field of an
 * export payload is the schema stamp that lets an importer tell a newer
 * (future) payload apart from a corrupt one — see `getExportValidationError`.
 * No separate stamp field exists on purpose: adding one would change the
 * signed export format and break existing backups/tests.
 */
export const KNOWN_EXPORT_VERSIONS = [LEGACY_EXPORT_VERSION, EXPORT_VERSION] as const;

/**
 * Whether an export `version` stamp was never produced by a known release.
 * An unknown stamp together with an unknown `privacy_mode` most likely means
 * a future value; the same unknown value under a known stamp means corruption.
 */
export function isUnrecognizedExportVersion(version: unknown): boolean {
  if (typeof version !== 'string') {
    return true;
  }
  return version !== LEGACY_EXPORT_VERSION && version !== EXPORT_VERSION;
}

/** Machine-readable reason for a rejected settings export payload. */
export type ExportValidationReason =
  | 'not_an_object'
  | 'missing_version'
  | 'missing_exported_at'
  | 'missing_settings'
  | 'missing_required_key'
  | 'missing_api_key'
  | 'unknown_privacy_mode'
  | 'unsafe_daily_note_path'
  | 'unsafe_export_path';

export interface ExportValidationError {
  /** Top-level field or `settings.<key>` that failed validation. */
  field: string;
  reason: ExportValidationReason;
  /** `typeof` the offending value (`missing` when a required key is absent). */
  receivedType: string;
  /** Length of the offending string value, when applicable. */
  receivedLength?: number;
  /**
   * Truncated preview (first 64 chars) of an offending string value.
   * Deliberately not the full value: a corrupt payload can carry arbitrary
   * text, and while log details pass through the central PII/sanitizer
   * pipeline, bounding the size keeps the record safe by construction.
   */
  receivedPreview?: string;
  /** Raw `version` stamp of the rejected payload, when present. */
  exportVersion?: unknown;
  /** True when the stamp itself was never produced by a known release. */
  isUnrecognizedVersion: boolean;
}

/** Max chars of an offending string value kept in a validation error. */
const INVALID_VALUE_PREVIEW_LIMIT = 64;

function typeName(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (value === undefined) {
    return 'missing';
  }
  return typeof value;
}

/**
 * Structured validation for export payloads. Returns `null` when the payload
 * is valid, otherwise the first failure with field/reason details so callers
 * can record *why* a backup was rejected (fail-closed is preserved: every
 * non-null result still means rejection).
 */
export function getExportValidationError(data: unknown): ExportValidationError | null {
  if (typeof data !== 'object' || data === null) {
    return {
      field: '(root)',
      reason: 'not_an_object',
      receivedType: typeName(data),
      isUnrecognizedVersion: true,
    };
  }

  const obj = data as Record<string, unknown>;
  const exportVersion = obj.version;
  const isUnrecognizedVersion = isUnrecognizedExportVersion(exportVersion);

  // Check required fields
  if (typeof exportVersion !== 'string') {
    return {
      field: 'version',
      reason: 'missing_version',
      receivedType: typeName(exportVersion),
      isUnrecognizedVersion,
    };
  }

  if (typeof obj.exportedAt !== 'string') {
    return {
      field: 'exportedAt',
      reason: 'missing_exported_at',
      receivedType: typeName(obj.exportedAt),
      exportVersion,
      isUnrecognizedVersion,
    };
  }

  if (typeof obj.settings !== 'object' || obj.settings === null) {
    return {
      field: 'settings',
      reason: 'missing_settings',
      receivedType: typeName(obj.settings),
      exportVersion,
      isUnrecognizedVersion,
    };
  }

  const settings = obj.settings as Record<string, unknown>;

  // Key presence below is skipped when the payload declares keys excluded.
  const apiKeyExcluded = obj.apiKeyExcluded === true;

  // Current format requires the full SSOT-derived set; older formats are
  // validated against their frozen contract so legacy exports stay importable
  // (setAll() merges over current settings, filling anything the payload lacks).
  const isCurrentFormat = obj.version === EXPORT_VERSION;
  const requiredKeys = isCurrentFormat ? REQUIRED_EXPORT_KEYS : LEGACY_REQUIRED_EXPORT_KEYS;

  for (const key of requiredKeys) {
    if (!(key in settings)) {
      return {
        field: `settings.${key}`,
        reason: 'missing_required_key',
        receivedType: 'missing',
        exportVersion,
        isUnrecognizedVersion,
      };
    }
  }

  // API key presence is required only when the payload claims to include keys.
  if (!apiKeyExcluded) {
    const apiKeyKeys = isCurrentFormat ? API_KEY_FIELDS : LEGACY_API_KEY_FIELDS;
    for (const key of apiKeyKeys) {
      if (isCurrentFormat && ADDITIVE_EXPORT_KEYS.has(key)) continue;
      if (!(key in settings)) {
        return {
          field: `settings.${key}`,
          reason: 'missing_api_key',
          receivedType: 'missing',
          exportVersion,
          isUnrecognizedVersion,
        };
      }
    }
  }

  // Value-range check: a corrupted `privacy_mode` would otherwise be carried into
  // settings and fail open in the pipeline (masking off while cloud AI stays on).
  // `cloud_only` is a legal explicit choice; unknown values are rejected instead
  // of being silently repaired, so the user learns the backup is damaged.
  const exportedPrivacyMode = settings['privacy_mode'];
  if (exportedPrivacyMode !== undefined && !isPrivacyMode(exportedPrivacyMode)) {
    return {
      field: 'settings.privacy_mode',
      reason: 'unknown_privacy_mode',
      receivedType: typeName(exportedPrivacyMode),
      ...(typeof exportedPrivacyMode === 'string'
        ? {
            receivedLength: exportedPrivacyMode.length,
            receivedPreview: exportedPrivacyMode.slice(0, INVALID_VALUE_PREVIEW_LIMIT),
          }
        : {}),
      exportVersion,
      isUnrecognizedVersion,
    };
  }

  // Value-safety check for path-like settings fields (review follow-up,
  // PBI 2026-12-03-01/-02 daily note path/filename, PBI 2026-12-04-01 export
  // folder): save-time validation rejects traversal, protocol schemes, and
  // absolute paths, but an import would otherwise bypass it and carry a value
  // that silently falls back (export folder) or throws on every recording
  // (daily note path). Reject the payload instead of silently repairing it
  // (same fail-closed policy as privacy_mode above). Each table carries the
  // reason its field group reports.
  const unsafePathChecks: ReadonlyArray<readonly [
    keyof Settings & string,
    (value: string) => string | null,
    ExportValidationReason,
  ]> = [
    ...DAILY_NOTE_PATH_JUDGES.map((entry) => [...entry, 'unsafe_daily_note_path'] as const),
    ...EXPORT_PATH_JUDGES.map((entry) => [...entry, 'unsafe_export_path'] as const),
  ];
  for (const [pathKey, judge, reason] of unsafePathChecks) {
    const pathValue = settings[pathKey];
    if (pathValue === undefined) continue;
    if (typeof pathValue !== 'string' || judge(pathValue) !== null) {
      return {
        field: `settings.${pathKey}`,
        reason,
        receivedType: typeName(pathValue),
        ...(typeof pathValue === 'string'
          ? {
              receivedLength: pathValue.length,
              receivedPreview: pathValue.slice(0, INVALID_VALUE_PREVIEW_LIMIT),
            }
          : {}),
        exportVersion,
        isUnrecognizedVersion,
      };
    }
  }

  return null;
}

/**
 * Validate export data structure
 * @param {unknown} data - data to validate
 * @returns {boolean} true if data is valid
 */
export function validateExportData(data: unknown): boolean {
  return getExportValidationError(data) === null;
}

/**
 * Import settings from JSON string
 * @param {string} jsonData - JSON string containing export data
 * @returns {Promise<Settings|null>} imported Settings or null if validation fails
 */
export async function importSettings(
  jsonData: string,
  opts?: ImportSettingsOptions
): Promise<Settings | null> {
  return runSettingsImport(
    jsonData,
    {
      failureMessage: 'Failed to import settings',
      invalidStructureMessage: 'Import rejected: invalid export structure',
      authenticate: authenticateSignedExport,
    },
    opts
  );
}

/**
 * Plaintext-flow authentication hook: signature presence + HMAC verification
 * (VULN-009). Unsigned files are rejected outright and a failed verification
 * is never overridden — no force-import path exists. Rejection logging stays
 * here so the error codes remain pinned.
 */
async function authenticateSignedExport(
  jsonData: string,
  opts: ImportSettingsOptions | undefined
): Promise<SettingsExportData | null> {
  const parsed = JSON.parse(jsonData) as SettingsExportData;

  // 【セキュリティ強化】署名があるかチェック
  // 【実装方針】: 署名なしファイルは即時拒否（警告ダイアログあり＝i18n化済み）
  // 【テスト対応】: settingsExportImport-signature.test.ts
  // 🟢 信頼性レベル: 青信号（要件定義書の署名強化仕様通り）
  if (!parsed.signature) {
    await logError(
      'Import rejected: Missing signature',
      {},
      ErrorCode.SETTINGS_SIGNATURE_FAILURE,
      'settingsExportImport.ts'
    );
    // Rejection is surfaced by the UI layer (importNoSignature status);
    // utils must not open dialogs (PBI 2026-09-17-19).
    return null; // 旧形式の互換性を削除
  }

  // 署名を除いてハッシュ計算
  const { signature, ...dataForVerification } = parsed;
  const dataJson = JSON.stringify(dataForVerification, null, 2);

  const verifier: ImportHmacVerifier = opts?.signer ?? exportHmacSigner;
  if (!(await verifier.verify(dataJson, signature))) {
    await logError(
      'Signature verification failed',
      {},
      ErrorCode.SETTINGS_SIGNATURE_FAILURE,
      'settingsExportImport.ts'
    );
    // VULN-009 fix: reject import unconditionally when signature verification fails
    // Do not allow force-import via confirm() dialog as it bypasses integrity check
    return null;
  }

  return parsed;
}

/**
 * Profile migration import (PBI 2026-11-06-03): apply a settings file that
 * was signed by a DIFFERENT profile's HMAC key (Edge/Chrome/Firefox or
 * another profile of the same browser).
 *
 * This is the only path that skips HMAC verification, and it must only run
 * after an explicit user confirmation (`showConfirmDialog` in the UI layer —
 * this function never opens dialogs itself, mirroring `importSettings`).
 * Everything else matches the normal path: size cap, structure validation,
 * API-key exclusion, and device-local state stripping
 * (`finalizeImportedSettings`). A successful application is audit-logged.
 *
 * The normal `importSettings` above is untouched: foreign-signed files keep
 * being rejected there (VULN-009).
 */
export async function importSettingsForMigration(
  jsonData: string,
  opts?: MigrationImportSettingsOptions
): Promise<Settings | null> {
  return runSettingsImport(
    jsonData,
    {
      failureMessage: 'Failed to import migration settings',
      invalidStructureMessage: 'Migration import rejected: invalid export structure',
      // Structure gate stays fail-closed: only the origin check (HMAC against
      // THIS profile's key) is skipped. A corrupt payload is still rejected.
      authenticate: async (raw) => JSON.parse(raw) as SettingsExportData,
      afterFinalize: async (parsed) => {
        const hadSignature = typeof parsed.signature === 'string' && parsed.signature.length > 0;
        // 成功時の監査ログに失敗用コードを付けない (エラー集計を汚すため)。
        // 拒否時は上記の SETTINGS_IMPORT_FAILURE が付く。
        await logWarn(
          'Settings migration import applied (signature check skipped by explicit user confirmation)',
          { hadSignature },
          undefined,
          'settingsExportImport.ts'
        );
      },
    },
    opts
  );
}
