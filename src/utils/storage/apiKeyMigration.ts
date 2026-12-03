// @layer 1 — Infrastructure
/**
 * storage/apiKeyMigration.ts
 *
 * API-key field contract + legacy-100k decrypt fallback + the pure
 * migration/decrypt core (PBI 2026-12-03-10 split of the former 831-line
 * settingsMigration.ts, following the encryptionSession split precedent
 * PBI 2026-11-28-04). No storage writes: re-encryption results are returned to
 * the caller (SettingsRepository.getAll) to persist via a StoragePort, keeping
 * this module side-effect free.
 */

import { ErrorCode } from '../logger/types.js';
import { logError, logWarn } from '../logger/api.js';
import { errorMessage } from '../errorUtils.js';
import { isEncryptionLockedError } from './encryptionLockedError.js';
import { isEncrypted, encryptApiKey, decryptApiKey } from '../crypto/index.js';
// Legacy key derivation fallback for 29-12 migration: 6.7.89 changed PBKDF2
// from 100k to 600k. Existing encrypted API keys with 100k-derived keys fail
// to decrypt with 600k. Try legacy 100k for both anonymous (secret/salt) and
// master-password modes. (Import moved to the header, PBI 2026-12-03-10 —
// it used to sit mid-file between exports.)
import { deriveLegacyKeyFromStoredSecret } from '../crypto/kdfNegotiator.js';
import type { EncryptedData } from '../crypto/types.js';
import { getOrCreateEncryptionKey } from './encryptionSession.js';
import { StorageKeys, type StorageKey, type StorageKeyValues, type Settings } from './types.js';
import { asStorageKeys } from './apiKeyFields.js';
import { DEFAULT_SETTINGS } from './defaults.js';
import { dropDerivedUblockRules } from '../derivedUblockRules.js';
import { ChromeStoragePort } from './storagePort.js';

export const API_KEY_FIELDS: StorageKey[] = asStorageKeys();

/**
 * Injected seams for the legacy-100k decryption fallback (PBI 2026-10-16-12).
 *
 * The fallback needs two storage-derived inputs: the master-password mode
 * flag and the legacy key derived from the stored salt/secret. Both arrive as
 * arguments (or injected callbacks) so the decrypt path runs on any
 * StoragePort — including InMemoryStoragePort in tests — without touching
 * chrome.storage.local. When omitted, the legacy storage-backed behavior is
 * preserved (flag read + deriveLegacyKeyFromStoredSecret).
 */
export interface LegacyDecryptFallbackOptions {
    /** Master-password mode flag (value or thunk). Read from storage when omitted. */
    isMasterPasswordEnabled?: boolean | (() => boolean | Promise<boolean>);
    /** Legacy-100k key derivation. Defaults to deriveLegacyKeyFromStoredSecret. */
    deriveLegacyKey?: () => Promise<CryptoKey | null>;
}

async function tryDecryptWithLegacyFallback(
    encryptedValue: EncryptedData,
    currentKey: CryptoKey,
    field: StorageKey,
    fallback?: LegacyDecryptFallbackOptions,
): Promise<{ decrypted: string | null; legacySucceeded: boolean }> {
    try {
        const decrypted = await decryptApiKey(encryptedValue, currentKey, field);
        return { decrypted, legacySucceeded: false };
    } catch {
        // Try legacy 100k iteration fallback
        try {
            const flag = fallback?.isMasterPasswordEnabled;
            const isMasterEnabled = typeof flag === 'function'
                ? Boolean(await flag())
                : (flag ?? await readMasterPasswordEnabledFromStorage());

            if (isMasterEnabled) {
                // Master-password mode: legacy fallback requires cached password which is not exposed.
                // verifyPasswordWithPBKDF2 already handles legacy iteration on unlock, so return failure
                // and let the next unlock migrate.
                return { decrypted: null, legacySucceeded: false };
            }

            // Anonymous mode: derive legacy 100k key from same secret/salt
            // PBI 2026-09-15-13: the hand-written PBKDF2 derive moved to
            // kdfNegotiator.deriveLegacyKeyFromStoredSecret.
            const derive = fallback?.deriveLegacyKey ?? deriveLegacyKeyFromStoredSecret;
            const legacyKey = await derive();
            if (!legacyKey) return { decrypted: null, legacySucceeded: false };
            const decrypted = await decryptApiKey(encryptedValue, legacyKey, field);
            return { decrypted, legacySucceeded: true };
        } catch {
            // Fail-closed (WHY, PBI 2026-12-03-10): an unexpected failure in the
            // legacy path must never report `legacySucceeded: true` — that flag
            // is what drives the "migrated to current KDF" re-encryption — and
            // must not rethrow either: the outer catch already swallowed the
            // current-key failure, so a rethrow here would abort the whole
            // field sweep and misreport this key-derive hiccup as a
            // CRYPTO_KEY_DERIVE_FAILURE for the entire settings read. Returning
            // failure isolates the damage to THIS field: the caller logs
            // CRYPTO_DECRYPTION_FAILURE, keeps the ciphertext untouched and
            // surfaces it via `unrecoverable` for a re-auth prompt.
            return { decrypted: null, legacySucceeded: false };
        }
    }
}

/**
 * Legacy storage-backed flag read — only used when no injected flag is given.
 * Goes through the StoragePort seam like every other read in this layer
 * (PBI 2026-12-03-10): ChromeStoragePort wraps chrome.storage.local, so the
 * production path is unchanged. The injected-flag contract keeps priority —
 * this default read only runs when the caller supplied no flag and no thunk.
 */
async function readMasterPasswordEnabledFromStorage(): Promise<boolean> {
    const port = new ChromeStoragePort();
    const stored = await port.get([StorageKeys.MASTER_PASSWORD_ENABLED]);
    return Boolean(stored[StorageKeys.MASTER_PASSWORD_ENABLED]);
}

/**
 * Typed single-field write into the merged settings blob.
 *
 * Every API_KEY_FIELDS entry is a `string | undefined` slot in
 * StorageKeyValues (pinned by apiKeyFields.test.ts), so a string value is
 * assignable through this one helper. Keeping the write here confines the
 * two-step cast that used to be repeated inline at each write site and that
 * disabled the StorageKeyValues typing there (storage contract unchanged).
 */
function assignApiKeyField(merged: Settings, field: StorageKey, value: string): void {
    (merged as Record<StorageKey, StorageKeyValues[StorageKey]>)[field] = value;
}

export interface ApplyMigrationsOptions extends LegacyDecryptFallbackOptions {
  /** Key provider for decrypt/re-encrypt; defaults to getOrCreateEncryptionKey (chrome path) */
  getEncryptionKey?: () => Promise<CryptoKey>;
}

/**
 * Legacy boolean contract for the options parameter (the old `rawEncrypted`
 * flag). Callers that predate the options object may pass `true`/`false`;
 * both mean "no options". Declared on the core so the wrappers forward the
 * caller's argument without a cast.
 */
type ApplyMigrationsOptionsContract = ApplyMigrationsOptions | boolean;

export interface ApplyMigrationsResult {
  settings: Settings;
  /** Fields that were plaintext and were re-encrypted — caller should persist via StoragePort */
  reEncrypted: Record<string, unknown>;
  /**
   * API-key fields whose stored ciphertext could not be decrypted with either
   * the current or the legacy key. The original ciphertext is preserved
   * untouched in `settings` (never blanked) so a later write cannot
   * permanently destroy it; callers should surface these fields via a
   * re-authentication prompt instead of treating them as empty.
   */
   unrecoverable: StorageKey[];
  /** True when the key provider refused because the session is locked; ciphertext is left untouched in `settings`. */
  locked: boolean;
}

async function applyMigrationsCore(
    rawSettings: Settings,
    opts?: ApplyMigrationsOptionsContract
): Promise<ApplyMigrationsResult> {
    // BackwardCompat: a boolean (legacy rawEncrypted flag) is a no-op —
    // normalize once so the body below stays fully typed.
    const options: ApplyMigrationsOptions | undefined =
        typeof opts === 'boolean' ? undefined : opts;
    const merged = { ...DEFAULT_SETTINGS, ...rawSettings };
    if (!(StorageKeys.OBSIDIAN_ENABLED in rawSettings)) {
        const apiKey = merged[StorageKeys.OBSIDIAN_API_KEY] as string | undefined;
        merged[StorageKeys.OBSIDIAN_ENABLED] = !!(apiKey && apiKey.length >= 16);
    }
    if (!(StorageKeys.AI_PROVIDER_PRIORITY_LIST in rawSettings)) {
        const legacyProvider = merged[StorageKeys.AI_PROVIDER] as string | undefined;
        merged[StorageKeys.AI_PROVIDER_PRIORITY_LIST] = legacyProvider ? [{ provider: legacyProvider }] : [];
    }
    if (!(StorageKeys.LOCAL_MARKDOWN_EXPORT_TIMING in rawSettings)) {
        const legacyAutoEnabled = merged[StorageKeys.LOCAL_MARKDOWN_EXPORT_AUTO_ENABLED];
        merged[StorageKeys.LOCAL_MARKDOWN_EXPORT_TIMING] = legacyAutoEnabled ? 'idle' : 'manual';
    }
    // PBI 2026-11-06-01: `ublock_rules` は `ublock_sources` からの導出
    // キャッシュであり永続化しない。旧二重データ・旧エクスポート由来の
    // 二重分を読み時点で空の正規形に畳む (export は getAll 経由のため、
    // 触らずに小さくなる)。sources 空の rules-only 旧形式は保持する。
    // 無音で行う: 毎 getAll で走るためログは出さない。
    merged[StorageKeys.UBLOCK_RULES] = dropDerivedUblockRules(
        merged[StorageKeys.UBLOCK_SOURCES],
        merged[StorageKeys.UBLOCK_RULES],
    );
    const reEncrypted: Record<string, unknown> = {};
    const unrecoverable: StorageKey[] = [];
    let locked = false;
    try {
        const keyProvider = options?.getEncryptionKey ?? getOrCreateEncryptionKey;
        const key = await keyProvider();
        for (const field of API_KEY_FIELDS) {
            const value = merged[field];
            if (isEncrypted(value)) {
                const attempt = await tryDecryptWithLegacyFallback(value, key, field, options);
                if (attempt.decrypted !== null) {
                    assignApiKeyField(merged, field, attempt.decrypted);
                    // If legacy fallback succeeded, re-encrypt with current key for migration
                    if (attempt.legacySucceeded) {
                        try {
                            const reEncryptedValue = await encryptApiKey(attempt.decrypted, key, field);
                            reEncrypted[field] = reEncryptedValue;
                            await logWarn(`Migrated ${field} from legacy 100k to 600k KDF`, { field }, undefined, 'settingsMigration');
                        } catch (error: unknown) {
                            // Re-encryption is best-effort: the value stays
                            // readable via the legacy path. The WARN keeps the
                            // stalled migration visible (was silent).
                            await logWarn(`Failed to re-encrypt ${field} with current KDF`, { field, error: errorMessage(error) }, undefined, 'settingsMigration');
                        }
                    }
                } else {
                    await logError(`Failed to decrypt ${field} (both current and legacy)`, { field }, ErrorCode.CRYPTO_DECRYPTION_FAILURE);
                    // Preserve the original ciphertext so a subsequent write
                    // cannot permanently destroy it; report via unrecoverable
                    // for a re-authentication prompt instead of blanking.
                    unrecoverable.push(field);
                }
            } else if (typeof value === 'string' && value.length > 0) {
                await logWarn(
                    `Plaintext API key detected: ${field}`,
                    { field },
                    undefined,
                    'settingsStore',
                );
                try {
                    const encrypted = await encryptApiKey(value, key, field);
                    assignApiKeyField(merged, field, value);
                    reEncrypted[field] = encrypted;
                } catch (e) {
                    await logError(`Failed to re-encrypt plaintext ${field}`, { error: errorMessage(e), field }, ErrorCode.CRYPTO_ENCRYPTION_FAILURE);
                }
            }
        }
    } catch (e) {
        if (isEncryptionLockedError(e)) {
            locked = true;
            await logWarn('Encryption key unavailable: session is locked', {}, undefined, 'settingsMigration');
        } else {
            await logError('Failed to get encryption key for decryption', { error: errorMessage(e) }, ErrorCode.CRYPTO_KEY_DERIVE_FAILURE);
        }
    }
    return { settings: merged, reEncrypted, unrecoverable, locked };
}

/**
 * Pure migration + decrypt. No direct chrome.storage writes.
 * Plaintext re-encryption is collected in `reEncrypted` for the caller (Settings.getAll)
 * to persist via StoragePort, keeping this function side-effect free.
 * Overload keeps legacy callers (returning Settings) working.
 */
export async function applyMigrationsAndDecrypt(
    rawSettings: Settings,
    opts?: ApplyMigrationsOptionsContract
): Promise<Settings> {
    return (await applyMigrationsCore(rawSettings, opts)).settings;
}

export async function applyMigrationsAndDecryptWithReEncrypt(
    rawSettings: Settings,
    opts?: ApplyMigrationsOptionsContract
): Promise<ApplyMigrationsResult> {
    return applyMigrationsCore(rawSettings, opts);
}
