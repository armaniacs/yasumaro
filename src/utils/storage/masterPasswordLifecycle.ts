// @layer 1 — Infrastructure (depends on Layer 0 only)
/**
 * storage/masterPasswordLifecycle.ts
 *
 * Master password lifecycle (PBI 2026-11-28-04 split of encryptionSession.ts):
 * set / unlock / verify-with-rehash / change / remove / forgot-recovery, the
 * rotation procedure shared by set and change, and the lifecycle error
 * classes. Session cache mutations go through the encryptionSessionCore.ts
 * accessors in the exact sequence the monolith used; API key re-encryption
 * delegates to apiKeyReencryption.ts and the plaintext-secret re-wrap after
 * unlock delegates to anonymousSecretEnvelope.ts (one-way imports, no cycles).
 * Public consumers keep importing the encryptionSession.ts facade.
 */
import { logInfo, logDebug } from '../logger/api.js';
import { calculatePasswordStrength } from '../masterPassword.js';
import { errorMessage } from '../errorUtils.js';
import {
    generateSalt,
    hashPasswordWithPBKDF2,
    verifyPasswordWithPBKDF2,
    ENVELOPE_ITERATIONS,
    bytesToBase64,
    base64ToBytes,
} from '../crypto/index.js';
import { validatePasswordPolicy } from '../crypto/cryptoParams.js';
import { constantTimeCompare } from '../crypto/index.js';
import { withRotationLock } from './rotationLock.js';
import { StorageKeys } from './types.js';
import { ChromeStoragePort } from './storagePort.js';
import { StorageTransaction } from './storageTransaction.js';
import { API_KEY_FIELD_NAMES } from './apiKeyFields.js';
import { checkRateLimit, recordFailedAttempt, resetFailedAttempts } from '../rateLimiter.js';
import {
    validateStoredIterations,
    deriveKeyFromPassword,
    getOrCreateEncryptionKey,
    isMasterPasswordEnabled,
    withPreservedSessionCache,
    clearSessionKeyCache,
    getCachedMasterPassword,
    setCachedMasterPassword,
    setCachedEncryptionKey,
    setIsMasterPasswordRequired,
} from './encryptionSessionCore.js';
import {
    wrapPlaintextSecretAfterUnlock,
    getOrCreateAnonymousSecretKey,
} from './anonymousSecretEnvelope.js';
import { invalidateHmacSecretCache } from './exportHmacSecret.js';
import { readApiKeyPlacements, reencryptApiKeysToKek } from './apiKeyReencryption.js';

// ============================================================================
// Errors
// ============================================================================

/** Thrown by setMasterPassword when a master password already exists; use changeMasterPassword. */
export class MasterPasswordAlreadySetError extends Error {
  constructor() {
    super('MasterPasswordAlreadySetError: a master password is already set; use change with the current password');
    this.name = 'MasterPasswordAlreadySetError';
  }
}

/** Thrown when a rotation is retried with a different password than the interrupted one. */
export class PendingRotationMismatchError extends Error {
  constructor() {
    super('PendingRotationMismatchError: an interrupted master password rotation exists; retry with the password you entered before');
    this.name = 'PendingRotationMismatchError';
  }
}

// ============================================================================
// Shared rotation procedure
// ============================================================================

// Keys dropped when master-password protection is removed (adjudicated 4-key contract).
const DISABLE_REMOVED_KEYS = [
  StorageKeys.MASTER_PASSWORD_ENABLED,
  StorageKeys.MASTER_PASSWORD_SALT,
  StorageKeys.MASTER_PASSWORD_HASH,
  StorageKeys.IS_LOCKED,
] as const;

/**
 * Shared set/change body: rotate all API keys to a KEK derived from
 * `password`, then persist the new auth metadata in one write.
 *
 * The new salt is anchored in `MASTER_PASSWORD_PENDING_SALT` before any
 * ciphertext moves, and deleted only once the metadata carries it — so an
 * interrupted run re-derives the identical next KEK on retry (resume), while
 * a run that never reaches the metadata write leaves the anchor for the next
 * attempt instead of stranding migrated items.
 *
 * The anchor is the salt plus the hash of the entered password. A retry with
 * a different password is rejected with `PendingRotationMismatchError`.
 */
async function rotateToNewMasterPassword(options: {
  password: string;
  resolvePrevious: () => Promise<CryptoKey>;
  lockAfter: boolean;
}): Promise<void> {
  const policy = validatePasswordPolicy(options.password);
  if (!policy.ok) {
    throw new Error(policy.reason);
  }
  const port = new ChromeStoragePort();
  const anchored = await port.get([
    StorageKeys.MASTER_PASSWORD_PENDING_SALT,
    StorageKeys.MASTER_PASSWORD_PENDING_HASH,
  ]);
  const anchoredSalt = anchored[StorageKeys.MASTER_PASSWORD_PENDING_SALT] as string | undefined;
  const anchoredHash = anchored[StorageKeys.MASTER_PASSWORD_PENDING_HASH] as string | undefined;
  const saltBase64 = anchoredSalt ?? bytesToBase64(generateSalt());
  const salt = base64ToBytes(saltBase64);
  const hash = await hashPasswordWithPBKDF2(options.password, salt);
  if (anchoredSalt === undefined) {
    await port.set({
      [StorageKeys.MASTER_PASSWORD_PENDING_SALT]: saltBase64,
      [StorageKeys.MASTER_PASSWORD_PENDING_HASH]: hash,
    });
  } else if (anchoredHash !== undefined && !(await constantTimeCompare(hash, anchoredHash))) {
    // Thrown before the try/finally below: nothing has been written yet, so the
    // anchor and every ciphertext stay exactly as the interrupted run left them.
    throw new PendingRotationMismatchError();
  }
  try {
    await withPreservedSessionCache(async () => {
      // resolvePrevious stays inside the lazy resolver: a run with no
      // ciphertext must derive nothing (fast path inside reencryptApiKeysToKek).
      await reencryptApiKeysToKek({
        resolveKeys: async () => ({
          previous: await options.resolvePrevious(),
          next: await deriveKeyFromPassword(options.password, salt, ENVELOPE_ITERATIONS),
        }),
        port,
      });
      await chrome.storage.local.set({
        [StorageKeys.MASTER_PASSWORD_ENABLED]: true,
        [StorageKeys.MASTER_PASSWORD_SALT]: saltBase64,
        [StorageKeys.MASTER_PASSWORD_HASH]: hash,
        [StorageKeys.MASTER_PASSWORD_KDF_ITERATIONS]: ENVELOPE_ITERATIONS,
        [StorageKeys.IS_LOCKED]: options.lockAfter,
      });
    });
  } finally {
    const meta = await chrome.storage.local.get(StorageKeys.MASTER_PASSWORD_SALT);
    if (meta[StorageKeys.MASTER_PASSWORD_SALT] === saltBase64) {
      if (port.remove) await port.remove([StorageKeys.MASTER_PASSWORD_PENDING_SALT, StorageKeys.MASTER_PASSWORD_PENDING_HASH]);
      else throw new Error('StoragePort.remove is required to clean up the rotation anchor');
    }
  }
}

// ============================================================================
// Public lifecycle
// ============================================================================

/**
 * マスターパスワードを設定する
 *
 * 既存 API キーは旧 KEK（未設定時は匿名 KEK）から新 KEK へ再暗号化される。
 * 認証メタデータは read back 確認が通るまで書かない。
 * @param {string} password - マスターパスワード
 * @returns {Promise<boolean>} 成功した場合true
 */
export async function setMasterPassword(password: string): Promise<boolean> {
    await withRotationLock(async () => {
        // Outside the re-encryption path on purpose: with no ciphertext that path
        // never verifies the old KEK, so only this check stops a set from
        // overwriting an existing password's salt/hash without proving it.
        if (await isMasterPasswordEnabled()) {
            throw new MasterPasswordAlreadySetError();
        }
        await rotateToNewMasterPassword({
            password,
            resolvePrevious: () => getOrCreateEncryptionKey(),
            lockAfter: true,
        });
    });

    // 【セキュリティ修正】設定時はパスワードキャッシュをクリア（ロック状態で開始）
    setCachedMasterPassword(null);
    setIsMasterPasswordRequired(true);

    // キャッシュをクリア
    setCachedEncryptionKey(null);

    // Keep scoring for logInfo (strength still computed via shared scorer)
    const strength = calculatePasswordStrength(password);
    await logInfo(
        'Master password set',
        { strength: strength.score, level: strength.level },
        'storage/encryptionSession.ts'
    );

    return true;
}

/**
 * Shared atomic rehash: when a legacy hash was accepted, regenerate the hash
 * and the KDF iteration count in one write.
 */
async function rehashMasterPasswordIfNeeded(
    verifyResult: { needsRehash: boolean },
    password: string,
    salt: Uint8Array
): Promise<void> {
    if (!verifyResult.needsRehash) return;
    const newHash = await hashPasswordWithPBKDF2(password, salt);
    await chrome.storage.local.set({
        [StorageKeys.MASTER_PASSWORD_HASH]: newHash,
        [StorageKeys.MASTER_PASSWORD_KDF_ITERATIONS]: ENVELOPE_ITERATIONS,
    });
    logInfo('Migrated master password hash to stronger KDF (600,000 iterations)');
}

/**
 * One read of the master-password auth metadata shared by the three verify
 * paths (unlock / auth-modal self-verify / remove self-verify). The requested
 * key set and the parsed shape are the same as what each path read inline
 * before (PBI 10). The stored iteration count is returned raw on purpose:
 * the three paths report a corrupt record at different points (before or
 * after the enabled and presence checks), so each caller keeps its own
 * validateStoredIterations position and the error precedence is unchanged.
 */
async function readAuthMeta(): Promise<{
    enabled: boolean;
    storedHash: string | undefined;
    saltBase64: string | undefined;
    /** Raw stored value; each caller validates it with validateStoredIterations. */
    storedIterations: unknown;
}> {
    const meta = await chrome.storage.local.get([
        StorageKeys.MASTER_PASSWORD_ENABLED,
        StorageKeys.MASTER_PASSWORD_HASH,
        StorageKeys.MASTER_PASSWORD_SALT,
        StorageKeys.MASTER_PASSWORD_KDF_ITERATIONS,
    ]);
    return {
        enabled: Boolean(meta[StorageKeys.MASTER_PASSWORD_ENABLED]),
        storedHash: meta[StorageKeys.MASTER_PASSWORD_HASH] as string | undefined,
        saltBase64: meta[StorageKeys.MASTER_PASSWORD_SALT] as string | undefined,
        storedIterations: meta[StorageKeys.MASTER_PASSWORD_KDF_ITERATIONS],
    };
}

/**
 * マスターパスワードを検証し、セッションをアンロックする
 * @param {string} password - マスターパスワード
 * @returns {Promise<boolean>} 成功した場合true
 */
export async function unlockWithPassword(password: string): Promise<boolean> {
    // VULN-018 fix: check rate limit before attempting password verification
    const rateLimitResult = await checkRateLimit();
    if (!rateLimitResult.success) {
        throw new Error(rateLimitResult.error || 'Too many attempts. Please try again later.');
    }

    const meta = await readAuthMeta();

    if (!meta.enabled) {
        throw new Error('Master password not enabled');
    }

    const storedHash = meta.storedHash;
    const saltBase64 = meta.saltBase64;

    if (!storedHash || !saltBase64) {
        throw new Error('Master password data corrupted');
    }
    const storedIterations = validateStoredIterations(meta.storedIterations);

    const salt = base64ToBytes(saltBase64);
    // Pass stored iterations to enable constant-time verification:
    // when iterations is known, only one PBKDF2 pass is needed.
    const verifyResult = await verifyPasswordWithPBKDF2(password, storedHash, salt, storedIterations);

    if (verifyResult.isValid) {
        // VULN-019 fix: re-hash with new iteration count if legacy hash was used
        await rehashMasterPasswordIfNeeded(verifyResult, password, salt);
        // VULN-018 fix: reset failed attempts on successful authentication
        await resetFailedAttempts();
        // アクティビティ通知を送信（sessionAlarmsManager.tsへ）
        // PBI 2026-10-21-02: bare envelope — ACTIVITY_UPDATE is a NO_PAYLOAD
        // type and the legacy `payload: {}` emission no longer flows through
        // the strict shape gate.
        if (typeof chrome !== 'undefined' && typeof chrome.runtime?.sendMessage === 'function') {
            try {
                const sent = chrome.runtime.sendMessage({ type: 'ACTIVITY_UPDATE' } as never);
                void Promise.resolve(sent).catch((error: unknown) => {
                    // 送信失敗は無視（Service Workerが起動していない可能性）
                    logDebug('Failed to send activity update', { error: errorMessage(error) }, 'storage/encryptionSession.ts');
                });
            } catch (error) {
                logDebug('Failed to send activity update', { error: errorMessage(error) }, 'storage/encryptionSession.ts');
            }
        }
        setCachedMasterPassword(password);
        setCachedEncryptionKey(null); // 新しいキーを生成するためにキャッシュをクリア
        await chrome.storage.local.set({ [StorageKeys.IS_LOCKED]: false });
        await wrapPlaintextSecretAfterUnlock();
        return true;
    }

    // VULN-018 fix: record failed attempt
    await recordFailedAttempt();
    return false;
}

/**
 * Self-verify + rehash for the dashboard auth modal (no session unlock).
 *
 * The one canonical verify+rehash policy for every password path (set /
 * change / remove / auth-modal): stored-iterations constant-time verify,
 * then one atomic write of the regenerated hash and KDF iteration count
 * when a legacy hash was accepted. The auth-modal path previously rehashed
 * through a raw single-field `master_password_hash` write (no iterations
 * update, not atomic), leaving the stored count stale — the next
 * constant-time verify trusts the stored count and then rejected the
 * correct password.
 *
 * Rate limiting is the caller's job — the dashboard checks it in the auth
 * modal before calling (same contract as removeMasterPassword).
 */
export async function verifyMasterPasswordWithRehash(
    password: string
): Promise<{ success: boolean; error?: string }> {
    try {
        const meta = await readAuthMeta();
        if (!meta.enabled) {
            return { success: false, error: 'Master password not set' };
        }
        const storedHash = meta.storedHash;
        const saltBase64 = meta.saltBase64;
        if (!storedHash || !saltBase64) {
            return { success: false, error: 'Master password data corrupted' };
        }
        const storedIterations = validateStoredIterations(meta.storedIterations);
        const salt = base64ToBytes(saltBase64);
        // Stored iterations enable the constant-time verify (one PBKDF2 pass).
        const verifyResult = await verifyPasswordWithPBKDF2(password, storedHash, salt, storedIterations);
        if (!verifyResult.isValid) {
            return { success: false, error: 'Incorrect password' };
        }
        // Same atomic rehash contract as unlockWithPassword: hash and KDF
        // iteration count move together, so a stale stored count can never
        // sit next to an envelope hash and reject the correct password.
        await rehashMasterPasswordIfNeeded(verifyResult, password, salt);
        return { success: true };
    } catch (e: unknown) {
        return { success: false, error: errorMessage(e) };
    }
}

/**
 * マスターパスワードを再設定する（古いパスワード検証後）
 *
 * 既存 API キーは旧パスワード由来 KEK から新 KEK へ再暗号化される。
 * unlock は1回だけ呼ぶ（以前は新パスワードでも unlock していたが、read back
 * 確認が同等の保証をするため、レート制限の二重計上と KDF 2 回分を避ける）。
 * @param {string} oldPassword - 現在のマスターパスワード
 * @param {string} newPassword - 新しいパスワード
 * @returns {Promise<boolean>} 成功した場合true
 */
export async function changeMasterPassword(oldPassword: string, newPassword: string): Promise<boolean> {
    // まず古いパスワードでアンロック試行
    const isValid = await unlockWithPassword(oldPassword);
    if (!isValid) {
        return false;
    }

    await withRotationLock(() => rotateToNewMasterPassword({
        password: newPassword,
        // Session already holds the old KEK after unlock: no extra KDF.
        resolvePrevious: () => getOrCreateEncryptionKey(),
        lockAfter: false,
    }));

    // Take over the session with the new password (replaces the removed
    // second unlockWithPassword call and its extra KDF + rate-limit count).
    setCachedMasterPassword(newPassword);
    setCachedEncryptionKey(null);
    await logInfo('Master password changed', {}, 'storage/encryptionSession.ts');
    return true;
}

/**
 * マスターパスワード設定を解除する（API キーは匿名 KEK へ再暗号化して保持）
 *
 * 復号不能な項目が1件でもあれば ReencryptionAbortedError を投げ、認証
 * メタデータと元 ciphertext には一切触れない。
 * NOTE: rate limiting is the caller's job — the dashboard checks it in the
 * auth modal before calling. Direct callers (e.g. future message handlers)
 * must rate-limit the password attempts themselves.
 * @param {string} [password] - 現在のマスターパスワード（dashboard の認証モーダルが渡す）。省略時はセッションキャッシュを使う
 */
export async function removeMasterPassword(password?: string): Promise<void> {
    return withRotationLock(() => removeMasterPasswordUnlocked(password));
}

async function removeMasterPasswordUnlocked(password?: string): Promise<void> {
    const meta = await readAuthMeta();
    if (!meta.enabled) {
        // Idempotent cleanup when no master password is set: nothing is
        // encrypted under a master KEK, so there is nothing to migrate.
        await chrome.storage.local.remove([...DISABLE_REMOVED_KEYS]);
        setCachedMasterPassword(null);
        setIsMasterPasswordRequired(false);
        setCachedEncryptionKey(null);
        return;
    }
    const storedHash = meta.storedHash;
    const saltBase64 = meta.saltBase64;
    const storedIterations = validateStoredIterations(meta.storedIterations);
    if (!storedHash || !saltBase64) {
        throw new Error('CORRUPTION: master password metadata incomplete');
    }
    const oldPassword = password ?? getCachedMasterPassword();
    if (!oldPassword) {
        throw new Error('ENCRYPTION_LOCKED: Master password required');
    }
    const saltBytes = base64ToBytes(saltBase64);
    return withPreservedSessionCache(async () => {
        // Self-verify without a full unlock: the dashboard already rate-limits,
        // and flipping IS_LOCKED here would add writes before confirmation.
        const verifyResult = await verifyPasswordWithPBKDF2(
            oldPassword,
            storedHash,
            saltBytes,
            storedIterations
        );
        if (!verifyResult.isValid) {
            throw new Error('Incorrect password');
        }
        const previous = await deriveKeyFromPassword(oldPassword, saltBytes, storedIterations);
        // Drop the session key cache before resolving the next KEK:
        // getOrCreateAnonymousSecretKey() short-circuits on a cached key, and the
        // cache currently holds the master-derived key. Resolving "anonymous"
        // against it would re-encrypt under the same KEK being removed and strand
        // every API key. Previous is already derived above, so clearing is safe.
        clearSessionKeyCache();
        invalidateHmacSecretCache();
        const next = await getOrCreateAnonymousSecretKey();
        await reencryptApiKeysToKek({ resolveKeys: async () => ({ previous, next }) });

        await chrome.storage.local.remove([...DISABLE_REMOVED_KEYS]);

        setCachedMasterPassword(null);
        setIsMasterPasswordRequired(false);
        setCachedEncryptionKey(null);
    });
}

// Keys wiped by forgot recovery: the same 4-key disable contract as
// removeMasterPassword, plus the remaining protection auth records (KDF
// iteration count and pending rotation anchors). API keys are deleted
// separately in both placements. Everything else (hosts, ports, filters,
// prompts, history prefs, ...) is untouched.
const FORGOT_RECOVERY_REMOVED_KEYS = [
  ...DISABLE_REMOVED_KEYS,
  StorageKeys.MASTER_PASSWORD_KDF_ITERATIONS,
  StorageKeys.MASTER_PASSWORD_PENDING_SALT,
  StorageKeys.MASTER_PASSWORD_PENDING_HASH,
] as const;

/**
 * 忘れ復旧: 旧パスなしで保護を無効化しAPIキーを削除する (PBI 2026-11-23-04)。
 *
 * 通常の removeMasterPassword とは別経路で、旧パスもセッション文脈も要求
 * しない。旧パスなしでの維持 (再設定・変更) は不可とし、削除だけを許可する。
 * 削除対象は保護の認証記録と API キーのみ。他設定は残す。
 * 保護が無効の場合は何もせず 'Master password not enabled' を投げる。
 * NOTE: 既存の removeMasterPassword 等の挙動は変えないこと。
 */
export async function recoverForgotMasterPassword(): Promise<void> {
    return withRotationLock(async () => {
        if (!(await isMasterPasswordEnabled())) {
            throw new Error('Master password not enabled');
        }
        const port = new ChromeStoragePort();
        const { nested, scattered } = await readApiKeyPlacements(port);
        if (nested !== undefined && API_KEY_FIELD_NAMES.some((f) => f in nested)) {
            // Delta-only write through the transaction (persistReEncrypted
            // precedent): never spread a cached snapshot for the write.
            const tx = new StorageTransaction(port);
            await tx.withLock<Record<string, unknown>>('settings', (current) => {
                const next: Record<string, unknown> = { ...(current ?? {}) };
                for (const field of API_KEY_FIELD_NAMES) delete next[field];
                return next;
            });
        }
        const scatteredToRemove = API_KEY_FIELD_NAMES.filter((f) =>
            Object.prototype.hasOwnProperty.call(scattered, f)
        );
        if (scatteredToRemove.length > 0) {
            // Single remove without per-field withLock: field-level locks
            // would write `<field>_version` CAS records into user storage.
            await chrome.storage.local.remove(scatteredToRemove);
        }
        await chrome.storage.local.remove([...FORGOT_RECOVERY_REMOVED_KEYS]);

        setCachedMasterPassword(null);
        setIsMasterPasswordRequired(false);
        setCachedEncryptionKey(null);
        await logInfo(
            'Master password forgot recovery: protection disabled and API keys removed',
            {},
            'storage/encryptionSession.ts'
        );
    });
}
