// @layer 1 — Infrastructure (depends on Layer 0 only)
/**
 * storage/anonymousSecretEnvelope.ts
 *
 * Anonymous secret envelope management (PBI 2026-11-28-04 split of
 * encryptionSession.ts): the ENCRYPTION_SECRET envelope lifecycle for the
 * no-master-password KEK (session rescue, wrap/migrate, anonymous key
 * resolution) plus the HMAC signing secret and its cache. This module owns
 * the SECRET cache half of the old 4-var block (cachedHmacSecret), separate
 * from the key cache in encryptionSessionCore.ts.
 *
 * Imports encryptionSessionCore.ts one-way (state accessors + resolver
 * registration); the core never imports this module. Public consumers keep
 * importing the encryptionSession.ts facade.
 */
import { logDebug, logWarn, logError } from '../logger/api.js';
import { ErrorCode } from '../logger/types.js';
import { errorMessage } from '../errorUtils.js';
import {
    generateSalt,
    deriveKey,
    wrapSecretString,
    unwrapSecretString,
    isWrappedSecretString,
    bytesToBase64,
    base64ToBytes,
} from '../crypto/index.js';
import {
  getOrCreateSecretWrappingKey,
  loadSecretWrappingKey,
  wrapSecretWithKey,
  unwrapSecretWithKey,
  isSecretEnvelope,
  type SecretEnvelope,
} from '../crypto/secretWrappingKey.js';
import { QUARANTINE_SUFFIX } from '../crypto/hmacKeyStore.js';
import { hmacSignerForSecret, type HmacSigner } from '../crypto/hmacSigner.js';
import { StorageKeys } from './types.js';
import {
  getCachedEncryptionKey,
  setCachedEncryptionKey,
  registerAnonymousKeyResolver,
} from './encryptionSessionCore.js';
import { Mutex } from '../Mutex.js';
import { withCrossContextLock } from '../crossContextLock.js';

// ============================================================================
// Module-private secret state (secret cache half of the old 4-var block)
// ============================================================================

let cachedHmacSecret: string | null = null;
// getOrCreateEncryptionKey の session→local 復元・新規secret生成を排他制御する。
// アップデート直後に複数のメッセージハンドラからほぼ同時に呼ばれた場合、
// この区間をロックしないと片方が誤って新しいsecretを生成し、既存の
// 暗号化済みAPIキーが復号不能になる（2026-08-12インシデントの再発防止）。
const encryptionKeyMutex = new Mutex();

/** Web Locks name serializing first-time anonymous salt+secret creation across
 * extension pages and the service worker (see getOrCreateAnonymousSecretKey). */
export const ANONYMOUS_SECRET_INIT_LOCK_NAME = 'yasumaro:anonymous-secret-init';

// ============================================================================
// Anonymous secret envelope (ENCRYPTION_SECRET)
// ============================================================================

/**
 * 直前のバージョンでsession storageに一時的に移されたsecretを返す（救済マイグレーション）。
 * PBI 25-25: local への保存は行わない — 呼び出し側が envelope 化して保存する。
 * アップデートを跨いでsession storageが既にクリアされてしまったユーザーは復旧できない
 * （＝暗号化済みAPIキーの再入力が必要）。
 * @returns 復元できた場合はsecret、できなかった場合はundefined
 */
async function restoreSecretFromSessionIfPresent(): Promise<string | undefined> {
    if (!chrome.storage.session) return undefined;

    const sessionResult = await chrome.storage.session.get(StorageKeys.ENCRYPTION_SECRET);
    const sessionSecret = sessionResult[StorageKeys.ENCRYPTION_SECRET] as string | undefined;
    if (!sessionSecret) return undefined;

    return sessionSecret;
}

/**
 * One shared 32-byte random secret, base64-encoded (PBI 10). The encryption
 * secret and the HMAC signing secret use the same length and format, so the
 * generation lives in this single helper and cannot drift apart.
 */
function generateSecretBase64(): string {
    const secretBytes = crypto.getRandomValues(new Uint8Array(32));
    return bytesToBase64(secretBytes);
}

/** 初回: ランダムなソルトとシークレットを生成し、ラップ済み envelope として保存する。 */
async function generateAndPersistSecret(): Promise<{ saltBase64: string; secret: string }> {
    const salt = generateSalt();
    const saltBase64 = bytesToBase64(salt);
    const secret = generateSecretBase64();

    // PBI 25-25: 平文 Base64 を local に置かない。専用 KEK でラップした
    // envelope のみ保存する。KEK 利用不可時は fail closed（明示エラー） —
    // 平文保存へのフォールバックも自動再生成も行わない。
    const kek = await getOrCreateSecretWrappingKey();
    if (!kek) {
        throw new Error('ENCRYPTION_UNAVAILABLE: secret wrapping key unavailable (IndexedDB)');
    }
    const envelope = await wrapSecretWithKey(secret, kek);

    await chrome.storage.local.set({
        [StorageKeys.ENCRYPTION_SALT]: saltBase64,
        [StorageKeys.ENCRYPTION_SECRET]: envelope,
    });

    return { saltBase64, secret };
}

/**
 * 保存済み secret を envelope へ移行する。unwrap 確認後にだけ保存し、
 * 確認前は平文を除去しない（移行失敗で API キーを失わない順序）。
 * KEK 利用不可時は移行を延期し、legacy 導出を継続する。
 */
async function migrateLegacySecretToEnvelope(legacySecret: string): Promise<void> {
    const kek = await getOrCreateSecretWrappingKey();
    if (!kek) {
        // Not fail-closed: the legacy plaintext still decrypts every stored API
        // key, so refusing here would lock the user out of data they can read.
        // Deferring keeps the read path working; the next call migrates.
        logDebug('Secret migration deferred: wrapping key unavailable', undefined);
        return;
    }
    const envelope = await wrapSecretWithKey(legacySecret, kek);
    // Verify before replacing: an envelope that does not unwrap must never
    // displace the working plaintext.
    const roundTripped = await unwrapSecretWithKey(envelope, kek);
    if (roundTripped !== legacySecret) {
        throw new Error('ENCRYPTION_MIGRATION_FAILED: envelope round-trip mismatch');
    }
    await chrome.storage.local.set({ [StorageKeys.ENCRYPTION_SECRET]: envelope });
}

/**
 * Bound the CWE-312 plaintext fallback window (PBI 2026-11-27-08): when the
 * session-rescue path had to persist the secret as legacy plaintext because
 * the KEK store was unreachable, the anonymous read path that normally
 * migrates it never runs while a master password is enabled, so the plaintext
 * could outlive the session that created it. A successful unlock is the
 * guaranteed retry point — re-wrap then, best-effort. A failed wrap keeps the
 * plaintext working (fail-open preserved) and defers to the next unlock, so
 * the window stays bounded by retry rather than being closed by force.
 */
export async function wrapPlaintextSecretAfterUnlock(): Promise<void> {
    try {
        const stored = (await chrome.storage.local.get(StorageKeys.ENCRYPTION_SECRET))[
            StorageKeys.ENCRYPTION_SECRET
        ];
        // Envelopes are objects; a bare non-empty string is always the
        // legacy plaintext shape.
        if (typeof stored === 'string' && stored.length > 0) {
            await migrateLegacySecretToEnvelope(stored);
        }
    } catch (e) {
        logWarn(
            'Post-unlock secret wrap deferred; plaintext fallback window remains open',
            { error: errorMessage(e as Error) },
            undefined,
            'storage/encryptionSession.ts'
        );
    }
}

/**
 * マスターパスワード未設定時のキー取得（従来方式、マイグレーション準備）。
 *
 * 【重要】ENCRYPTION_SECRET は chrome.storage.local に保存する。
 * chrome.storage.session は拡張機能のアップデート時にクリアされる
 * ("session" storage area, cleared on extension update per Chrome's
 * Storage API contract) ため、ここに秘密を置くと updateのたびに
 * 秘密が失われ、既存の暗号化済みAPIキー（Obsidian/AI providerの
 * トークン）が復号不能になりデータロスを引き起こす（2026-08-12
 * インシデント: v6.7.42アップデート後にAPIキーが消失した報告）。
 *
 * session→local復元と新規secret生成は排他制御する。ロック待ち中に
 * 別の呼び出しが復元・生成を完了させている可能性があるため、ロック
 * 取得後は必ず chrome.storage.local を読み直す（ダブルチェック）。
 */
/**
 * @clusterInternal Anonymous (no master password) key resolution, mutex-guarded.
 * Registered with the core at load time and also called directly by
 * masterPasswordLifecycle's removeMasterPassword (which must clear the session
 * key cache first so the master-derived key is not reused as the anonymous KEK).
 */
export async function getOrCreateAnonymousSecretKey(): Promise<CryptoKey> {
    await encryptionKeyMutex.acquire();
    try {
        // 別の呼び出しがロック内で既にキー導出（PBKDF2, ~100k iterations）を
        // 完了させている場合、そのキャッシュを再利用して重複導出を避ける。
        const cached = getCachedEncryptionKey();
        if (cached) {
            return cached;
        }

        // クロスコンテキスト排他: 拡張ページと Service Worker は別モジュール実体
        // なので、モジュール内 Mutex だけでは初回の salt + secret 生成が両方で
        // 走り、片方が保存した secret と別の secret で暗号化した API キーが復号
        // 不能になる（2026-12-19 の CI flake）。Web Lock 待機後に storage を
        // 読み直し、他コンテキストが作った salt + secret を共有する。
        return await withCrossContextLock(ANONYMOUS_SECRET_INIT_LOCK_NAME, async () => {
            const cachedAfterLock = getCachedEncryptionKey();
            if (cachedAfterLock) {
                return cachedAfterLock;
            }

            const recheck = await chrome.storage.local.get([
                StorageKeys.ENCRYPTION_SALT,
                StorageKeys.ENCRYPTION_SECRET,
            ]);
            let saltBase64 = recheck[StorageKeys.ENCRYPTION_SALT] as string;
            const storedSecret = recheck[StorageKeys.ENCRYPTION_SECRET] as string | SecretEnvelope | undefined;
            let secret: string | undefined;

            if (saltBase64 && !storedSecret) {
                const restored = await restoreSecretFromSessionIfPresent();
                if (restored !== undefined) {
                    secret = restored;
                    // Session-rescued plaintext takes the same envelope road as
                    // legacy secrets — but durability wins over wrapping. Without a
                    // KEK the only copy would stay in chrome.storage.session, which
                    // Chrome clears on restart or update; a later read would then
                    // find a salt with no secret and regenerate the pair, orphaning
                    // every API key encrypted under the lost one. So keep the
                    // pre-PBI-25-25 behavior (plaintext in local) and wrap it on a
                    // later call.
                    const kek = await getOrCreateSecretWrappingKey();
                    if (!kek) {
                        await chrome.storage.local.set({ [StorageKeys.ENCRYPTION_SECRET]: restored });
                        await chrome.storage.session.remove(StorageKeys.ENCRYPTION_SECRET);
                    } else {
                        const envelope = await wrapSecretWithKey(restored, kek);
                        if ((await unwrapSecretWithKey(envelope, kek)) === restored) {
                            await chrome.storage.local.set({ [StorageKeys.ENCRYPTION_SECRET]: envelope });
                            await chrome.storage.session.remove(StorageKeys.ENCRYPTION_SECRET);
                        }
                    }
                }
            }

            if (storedSecret !== undefined && !secret) {
                if (isSecretEnvelope(storedSecret)) {
                    // Wrapped envelope: unwrap with the dedicated KEK. KEK loss
                    // is fail-closed — explicit error, no regeneration (which
                    // would orphan existing encrypted API keys), no deletion.
                    const kek = await loadSecretWrappingKey();
                    if (!kek) {
                        throw new Error('ENCRYPTION_UNAVAILABLE: secret wrapping key unavailable (IndexedDB)');
                    }
                    secret = await unwrapSecretWithKey(storedSecret, kek);
                } else if (typeof storedSecret === 'string') {
                    // Legacy plaintext: keep serving it (no data loss), then
                    // migrate to an envelope when the KEK is available.
                    secret = storedSecret;
                    await migrateLegacySecretToEnvelope(storedSecret);
                }
            }

            if (!saltBase64 && storedSecret !== undefined) {
                // Salt and secret are written in one set(), so a stored secret
                // without its salt means the record is damaged. Generating a fresh
                // pair here would replace the only copy of the wrapped secret and
                // orphan every API key encrypted under it, so report the
                // corruption instead — the same reason the KEK path above refuses
                // to regenerate. (A fresh install has neither key and still
                // generates normally.)
                throw new Error('CORRUPTION: encryption salt missing');
            }

            if (saltBase64 && !storedSecret && !secret) {
                // Session rescue found nothing. Generating a pair here would
                // overwrite the existing salt and orphan every API key encrypted
                // under it, so report the corruption and leave storage untouched.
                throw new Error('CORRUPTION: encryption secret missing');
            }

            if (!saltBase64 || !secret) {
                ({ saltBase64, secret } = await generateAndPersistSecret());
            }

            const salt = base64ToBytes(saltBase64);

            // ランダムなsecretとsaltからPBKDF2でキー導出
            const key = await deriveKey(secret, salt);
            setCachedEncryptionKey(key);
            return key;
        });
    } finally {
        encryptionKeyMutex.release();
    }
}

// Register the anonymous key resolver with the cluster core (dependency
// inversion: getOrCreateEncryptionKey dispatches here without importing this
// module). Runs at module load, which the facade guarantees.
registerAnonymousKeyResolver(getOrCreateAnonymousSecretKey);

// ============================================================================
// HMAC signing secret
// ============================================================================

/** 32バイトのランダムシークレットを生成し、ラップして local に保存して返す。 */
async function generateAndStoreHmacSecret(): Promise<string> {
    const secret = generateSecretBase64();
    const wrapped = await wrapSecretString(secret);
    await chrome.storage.local.set({ [StorageKeys.HMAC_SECRET]: wrapped });
    return secret;
}

/**
 * HMAC Secretを取得または作成する。
 * chrome.storage.local には AES-GCM でラップした envelope 形式でのみ保存し、
 * 平文base64は保存しない（設定インポート署名鍵の漏洩耐性のため）。
 * 旧形式（平文base64）が見つかった場合は透過的にラップ形式へ移行する。
 * @returns {Promise<string>} HMACシークレット（呼び出し元には従来通り平文文字列を返す）
 */
export async function getOrCreateHmacSecret(): Promise<string> {
    if (cachedHmacSecret) {
        return cachedHmacSecret;
    }

    const result = await chrome.storage.local.get(StorageKeys.HMAC_SECRET);
    const stored = result[StorageKeys.HMAC_SECRET];

    let secret: string;

    if (isWrappedSecretString(stored)) {
        try {
            secret = await unwrapSecretString(stored);
        } catch (e) {
            // The KEK lives outside storage.local (session cache plus the durable
            // IndexedDB store), so unwrapping an already-wrapped secret can fail
            // when the KEK is lost (e.g. browser restart with no durable key).
            // Self-heal instead of throwing: quarantine the old envelope FIRST —
            // the same "-quarantine" path as the consent and notification HMAC
            // keys — then generate a fresh secret and persist it wrapped.
            // Without the quarantine, the overwrite below would destroy the old
            // envelope without a trace (PBI 2026-10-18-15).
            await logError('Failed to unwrap HMAC secret, regenerating', { error: errorMessage(e as Error) }, ErrorCode.CRYPTO_ENCRYPTION_FAILURE);
            try {
                await chrome.storage.local.set({ [`${StorageKeys.HMAC_SECRET}${QUARANTINE_SUFFIX}`]: stored });
            } catch (quarantineError) {
                // Not swallowed: the quarantined envelope is the only trace of the
                // previous secret, so a quarantine failure must stay observable.
                await logError('Failed to quarantine the old HMAC secret envelope before regenerating', { error: errorMessage(quarantineError) }, ErrorCode.CRYPTO_ENCRYPTION_FAILURE);
            }
            secret = await generateAndStoreHmacSecret();
        }
    } else if (typeof stored === 'string' && stored.length > 0) {
        // Legacy plaintext secret: migrate to wrapped form.
        secret = stored;
        const wrapped = await wrapSecretString(secret);
        await chrome.storage.local.set({ [StorageKeys.HMAC_SECRET]: wrapped });
    } else {
        secret = await generateAndStoreHmacSecret();
    }

    cachedHmacSecret = secret;
    return secret;
}

/**
 * Signer for settings and log exports.
 *
 * Standard base64, because these signatures are written into files the user
 * downloads — switching the encoding would make every previously exported
 * backup fail verification on restore.
 *
 * The secret is resolved per call so a rotation (or a cache cleared by a
 * service worker restart) is picked up without rebuilding the signer.
 */
export const exportHmacSigner: HmacSigner = hmacSignerForSecret(getOrCreateHmacSecret, 'base64');

// ============================================================================
// @clusterInternal cache invalidation seams (composed by the facade)
// ============================================================================

/**
 * @clusterInternal Secret-cache half of the old clearEncryptionKeyCache
 * (the facade composes this with the core key cache clear so the public
 * behavior is unchanged).
 */
export function invalidateHmacSecretCache(): void {
    cachedHmacSecret = null;
}

/**
 * @clusterInternal Secret half of the old handleEncryptionStorageChange
 * (the facade composes this with the key-material half so the public
 * behavior is unchanged).
 */
export function handleHmacSecretStorageChange(
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string,
): void {
    if (areaName !== 'local') return;

    if (Object.prototype.hasOwnProperty.call(changes, StorageKeys.HMAC_SECRET)) {
        cachedHmacSecret = null;
    }
}
