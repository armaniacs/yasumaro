/**
 * crypto/hmacKeyStore.ts
 * HMAC署名鍵の管理（生成・ラップ・永続化・検証）
 *
 * chrome.storage.local / chrome.storage.session への副作用を持つ。
 * 汎用暗号プリミティブは crypto/primitives.ts を参照。
 */

import { errorMessage } from '../errorUtils.js';
import { ErrorCode } from '../logger/types.js';
import { logError, logWarn } from '../logger/api.js';
import { Mutex } from '../Mutex.js';
import { CRYPTO_PARAMS } from './cryptoParams.js';
import {
    getWebCrypto,
    ENVELOPE_ITERATIONS,
    bytesToBase64,
    base64ToBytes,
    wrapStringWithKey,
    unwrapStringWithKey,
} from './primitives.js';
import { loadDurableWrappingKey, saveDurableWrappingKey } from './durableKeyStore.js';
import { hmacSignerForKey, type HmacSigner } from './hmacSigner.js';
import { getSessionStoragePort } from '../storage/sessionStoragePort.js';

// ============================================================================
// Wrapping-key candidate stores — internal seam (PBI 2026-09-15-12)
// ============================================================================
// KEK 候補チェーン（session → legacy local → durable IDB → generate）の
// session/local 読みを注入可能にする seam。durableKeyStore と同じ override
// パターンで、チェーン全体（順序・最終 generate）を実ブラウザなしでテスト
// できる。ポリシー変更（候補の追加・順序変更）も override 経由で検証する。

export interface WrappingKeyCandidateStores {
    /** session から KEK の base64 を読む（現行セッション高速パス）。 */
    getSession(): Promise<string | undefined>;
    /** storage.local から旧 KEK の base64 を読む（678f879d 時代のエンベロープ互換）。 */
    getLegacyLocal(): Promise<string | undefined>;
}

function defaultWrappingKeyStores(): WrappingKeyCandidateStores {
    return {
        async getSession(): Promise<string | undefined> {
            const sessionResult = await getSessionStoragePort().get(HMAC_WRAPPING_KEY_SESSION);
            return sessionResult[HMAC_WRAPPING_KEY_SESSION] as string | undefined;
        },
        async getLegacyLocal(): Promise<string | undefined> {
            const localResult = await chrome.storage.local.get(HMAC_WRAPPING_KEY_SESSION);
            return localResult[HMAC_WRAPPING_KEY_SESSION] as string | undefined;
        },
    };
}

let candidateStoresOverride: WrappingKeyCandidateStores | null = null;

/** Test-only: replace the candidate stores (null restores the chrome default). */
export function setWrappingKeyStoresOverride(s: WrappingKeyCandidateStores | null): void {
    candidateStoresOverride = s;
}

function wrappingKeyStores(): WrappingKeyCandidateStores {
    return candidateStoresOverride ?? defaultWrappingKeyStores();
}

// Serialises get-or-create so two contexts calling in parallel converge on a
// single persisted key instead of each generating its own (VULN-039).
// Two locks, always acquired outer (signing key) -> inner (wrapping key), so
// getOrCreateWrappedHmacKey can call getOrCreateHmacWrappingKey while holding
// the outer lock without a cycle. Contention is negligible (keys created once).
const signingKeyMutex = new Mutex();
const wrappingKeyMutex = new Mutex();

// Same AES parameters primitives.ts derives/wraps with — SSOT via
// cryptoParams.ts so the KEK and the HMAC key never drift to a different size.
const KEY_LENGTH = CRYPTO_PARAMS.AES_KEY_LENGTH_BITS;
const IV_LENGTH = CRYPTO_PARAMS.AES_GCM_IV_LENGTH_BYTES;

const HMAC_SIGNATURE_KEY_STORAGE = 'notification-signature-key';
const HMAC_SIGNATURE_KEY_VERSION = '1'; // Version tracking for key rotation
const CONSENT_HMAC_SIGNATURE_KEY_STORAGE = 'privacy-consent-signature-key';
const CONSENT_HMAC_SIGNATURE_KEY_VERSION = '1'; // Version tracking for key rotation

// ============================================================================
// HMAC Key Wrapping (PBI-03: never store HMAC keys as plaintext base64)
// ============================================================================
// HMAC signing keys are wrapped with an AES-GCM key (KEK) and only the
// { wrapped, iv } envelope is persisted in chrome.storage.local. The KEK is
// stored in chrome.storage.session, which is not readable from the local
// storage area alone and is cleared when the browser closes.

const HMAC_WRAPPING_KEY_SESSION = 'hmac-wrapping-key';

// Shared with encryptionSession (HMAC_SECRET quarantine): one constant keeps
// the "-quarantine" key naming identical across the consent, notification, and
// settings-export signing keys (PBI 2026-10-18-15).
export const QUARANTINE_SUFFIX = '-quarantine';

// Logging must never block key regeneration (fail-open availability).
async function safeLog(fn: () => Promise<void>): Promise<void> {
    try {
        await fn();
    } catch {
        // Ignored on purpose.
    }
}

interface WrappedHmacKey {
    wrapped: string;
    iv: string;
}

function isWrappedHmacKey(data: unknown): data is WrappedHmacKey {
    return Boolean(
        data !== null &&
        data !== undefined &&
        typeof data === 'object' &&
        'wrapped' in data &&
        typeof (data as WrappedHmacKey).wrapped === 'string' &&
        (data as WrappedHmacKey).wrapped.length > 0 &&
        'iv' in data &&
        typeof (data as WrappedHmacKey).iv === 'string' &&
        (data as WrappedHmacKey).iv.length > 0
    );
}

/**
 * Derive a wrapping key (KEK) from a password using PBKDF2.
 * Intended for the master-password path: the derived key is stable across
 * sessions, so wrapped HMAC keys remain decryptable after a browser restart
 * (once the user unlocks). The default path (no master password) uses
 * getOrCreateHmacWrappingKey() instead.
 * @param {string} password - Master password
 * @param {Uint8Array} salt - Per-user salt
 * @returns {Promise<CryptoKey>} AES-GCM wrapping key
 */
export async function deriveHmacWrappingKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
    const webcrypto = getWebCrypto();
    const encoder = new TextEncoder();
    const baseKey = await webcrypto.subtle.importKey(
        'raw',
        encoder.encode(password),
        'PBKDF2',
        false,
        ['deriveKey']
    );
    return webcrypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: salt as BufferSource,
            iterations: ENVELOPE_ITERATIONS,
            hash: 'SHA-256'
        },
        baseKey,
        { name: 'AES-GCM', length: KEY_LENGTH },
        false,
        ['wrapKey', 'unwrapKey']
    );
}

/**
 * Get (or create) the session-scoped HMAC wrapping key.
 * Persisted in chrome.storage.local to preserve wrapped HMAC keys across
 * browser restarts. This is necessary for privacy consent signatures to
 * remain valid after browser closure. Session storage serves as a cache.
 * @returns {Promise<CryptoKey>} AES-GCM wrapping key
 */
async function getOrCreateHmacWrappingKey(): Promise<CryptoKey> {
    await wrappingKeyMutex.acquire();
    try {
        return await getOrCreateHmacWrappingKeyLocked();
    } finally {
        wrappingKeyMutex.release();
    }
}

async function getOrCreateHmacWrappingKeyLocked(): Promise<CryptoKey> {
    const webcrypto = getWebCrypto();
    const stores = wrappingKeyStores();

    // Candidate KEKs, in order: session cache (current session), the legacy
    // storage.local key (pre-M3 envelopes), and the durable IndexedDB key
    // (PBI 2026-09-14-09: non-extractable CryptoKey, survives restarts
    // without key material ever existing as bytes — restores the intent of
    // fix 678f879d while keeping the M3/VULN-010 posture). The first
    // candidate that unwraps the stored envelope wins.
    const candidates: Array<() => Promise<CryptoKey>> = [
        async () => {
            const sessionStored = await stores.getSession();
            if (typeof sessionStored === 'string' && sessionStored.length > 0) {
                return await webcrypto.subtle.importKey(
                    'raw',
                    base64ToBytes(sessionStored) as BufferSource,
                    { name: 'AES-GCM', length: KEY_LENGTH },
                    false,
                    ['wrapKey', 'unwrapKey', 'encrypt', 'decrypt']
                );
            }
            throw new Error('no session KEK');
        },
        async () => {
            const localStored = await stores.getLegacyLocal();
            if (typeof localStored === 'string' && localStored.length > 0) {
                const key = await webcrypto.subtle.importKey(
                    'raw',
                    base64ToBytes(localStored) as BufferSource,
                    { name: 'AES-GCM', length: KEY_LENGTH },
                    false,
                    ['wrapKey', 'unwrapKey', 'encrypt', 'decrypt']
                );
                // Cache in session for this browser session
                await getSessionStoragePort().set({ [HMAC_WRAPPING_KEY_SESSION]: localStored });
                return key;
            }
            throw new Error('no legacy local KEK');
        },
        async () => {
            const result = await loadDurableWrappingKey();
            if (result.outcome === 'loaded') return result.key;
            if (result.outcome === 'failure') {
                // Behavior unchanged (PBI 2026-10-21-10): the failure still
                // falls through to the next candidate and eventually a fresh
                // KEK. Only the reason is recorded, so a lost durable store is
                // not invisible behind a fresh install.
                await safeLog(() => logError(
                    'Failed to load the durable HMAC wrapping key; treating it as absent',
                    { error: errorMessage(result.error) },
                    ErrorCode.CRYPTO_HMAC_FAILURE,
                    'hmacKeyStore.ts'
                ));
            }
            throw new Error('no durable KEK');
        },
    ];

    for (const candidate of candidates) {
        try {
            return await candidate();
        } catch {
            // Try the next candidate.
        }
    }

    // All candidates exhausted (fresh install or post-restart with no durable
    // key): generate a new KEK. M3 mitigation: key material never touches
    // storage as bytes — persist it as a non-extractable CryptoKey in the
    // durable store (IndexedDB) and cache it in session.
    const keyBytes = webcrypto.getRandomValues(new Uint8Array(32));
    const keyBase64 = bytesToBase64(keyBytes);
    await getSessionStoragePort().set({ [HMAC_WRAPPING_KEY_SESSION]: keyBase64 });
    const key = await webcrypto.subtle.importKey(
        'raw',
        keyBytes as BufferSource,
        { name: 'AES-GCM', length: KEY_LENGTH },
        false,
        ['wrapKey', 'unwrapKey', 'encrypt', 'decrypt']
    );
    if (!(await saveDurableWrappingKey(key))) {
        await safeLog(() => logWarn(
            'Failed to persist durable HMAC wrapping key; it will be regenerated after the session cache is lost',
            {},
            ErrorCode.CRYPTO_HMAC_FAILURE,
            'hmacKeyStore.ts'
        ));
    }
    return key;
}

/**
 * Wrap an HMAC key with the given wrapping key (AES-GCM).
 * @returns {Promise<WrappedHmacKey>} Base64 wrapped key material and IV
 */
async function wrapHmacKey(key: CryptoKey, wrappingKey: CryptoKey): Promise<WrappedHmacKey> {
    const webcrypto = getWebCrypto();
    const iv = webcrypto.getRandomValues(new Uint8Array(IV_LENGTH));
    const wrapped = await webcrypto.subtle.wrapKey(
        'raw',
        key,
        wrappingKey,
        { name: 'AES-GCM', iv: iv as BufferSource }
    );
    return {
        wrapped: bytesToBase64(new Uint8Array(wrapped)),
        iv: bytesToBase64(iv),
    };
}

/**
 * Unwrap an HMAC key previously wrapped with wrapHmacKey.
 * @returns {Promise<CryptoKey>} Non-extractable HMAC-SHA256 key (sign/verify)
 */
async function unwrapHmacKey(wrapped: string, iv: string, wrappingKey: CryptoKey): Promise<CryptoKey> {
    const webcrypto = getWebCrypto();
    return webcrypto.subtle.unwrapKey(
        'raw',
        base64ToBytes(wrapped) as BufferSource,
        wrappingKey,
        { name: 'AES-GCM', iv: base64ToBytes(iv) as BufferSource },
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign', 'verify']
    );
}

/**
 * Import raw key material as an HMAC-SHA256 key
 * @param {Uint8Array} keyData - 32-byte key material
 * @param {boolean} extractable - Whether the returned key may be extracted (required for wrapKey)
 * @returns {Promise<CryptoKey>} HMAC-SHA256 signing key
 */
async function importHmacKey(keyData: Uint8Array, extractable: boolean): Promise<CryptoKey> {
    const webcrypto = getWebCrypto();
    return webcrypto.subtle.importKey(
        'raw',
        keyData as BufferSource,
        { name: 'HMAC', hash: 'SHA-256' },
        extractable,
        ['sign', 'verify']
    );
}

/**
 * Load an HMAC key from storage, unwrapping it when stored in encrypted form.
 * Generates a new key (and stores it wrapped) when none exists or when the
 * stored value cannot be unwrapped. Callers receive a non-extractable key.
 * @param {string} storageKey - chrome.storage.local key for the wrapped key
 * @param {string} versionKey - chrome.storage.local key for the format version
 * @returns {Promise<CryptoKey>} HMAC-SHA256 signing key
 */
async function getOrCreateWrappedHmacKey(storageKey: string, versionKey: string): Promise<CryptoKey> {
    await signingKeyMutex.acquire();
    try {
        return await getOrCreateWrappedHmacKeyLocked(storageKey, versionKey);
    } finally {
        signingKeyMutex.release();
    }
}

async function getOrCreateWrappedHmacKeyLocked(storageKey: string, versionKey: string): Promise<CryptoKey> {
    const webcrypto = getWebCrypto();

    try {
        const result = await chrome.storage.local.get([storageKey, versionKey]);
        const stored = result[storageKey];

        if (isWrappedHmacKey(stored)) {
            try {
                const wrappingKey = await getOrCreateHmacWrappingKey();
                return await unwrapHmacKey(stored.wrapped, stored.iv, wrappingKey);
            } catch (error: unknown) {
                await safeLog(() => logWarn(`Failed to unwrap HMAC key (${storageKey}), generating new one`, { error: errorMessage(error) }, ErrorCode.CRYPTO_HMAC_FAILURE, 'hmacKeyStore.ts'));
                // One generation only; storage.local.set below would otherwise destroy the old envelope.
                // Fail-open diagnostics: a quarantine write failure is logged via the safeLog seam
                // and never blocks key regeneration (PBI 14).
                await chrome.storage.local.set({ [`${storageKey}${QUARANTINE_SUFFIX}`]: stored }).catch((error: unknown) => safeLog(() => logError(`Failed to quarantine the unwrapped HMAC key envelope (${storageKey})`, { error: errorMessage(error) }, ErrorCode.CRYPTO_HMAC_FAILURE, 'hmacKeyStore.ts')));
                await safeLog(() => logError(
                    'HMAC key regenerated after unwrap failure; signatures made with the old key will no longer verify',
                    { storageKey, reason: errorMessage(error) },
                    ErrorCode.CRYPTO_HMAC_FAILURE,
                    'hmacKeyStore.ts'
                ));
            }
        } else if (typeof stored === 'string' && stored.length > 0) {
            // Legacy plaintext key (pre-PBI-03): wrap and persist the encrypted
            // form so the raw key material is no longer exposed in storage.local.
            try {
                const keyData = base64ToBytes(stored);
                const wrappingKey = await getOrCreateHmacWrappingKey();
                const extractableKey = await importHmacKey(keyData, true);
                const wrapped = await wrapHmacKey(extractableKey, wrappingKey);
                await chrome.storage.local.set({ [storageKey]: wrapped, [versionKey]: '1' });
                return await importHmacKey(keyData, false);
            } catch (error: unknown) {
                await safeLog(() => logWarn(`Failed to migrate plaintext HMAC key (${storageKey}), generating new one`, { error: errorMessage(error) }, ErrorCode.CRYPTO_HMAC_FAILURE, 'hmacKeyStore.ts'));
            }
        }
    } catch (error: unknown) {
        await safeLog(() => logWarn(`Failed to load HMAC key (${storageKey}), generating new one`, { error: errorMessage(error) }, ErrorCode.CRYPTO_HMAC_FAILURE, 'hmacKeyStore.ts'));
    }

    // Generate a fresh key and persist only its wrapped form
    const keyData = webcrypto.getRandomValues(new Uint8Array(32));
    const wrappingKey = await getOrCreateHmacWrappingKey();
    const extractableKey = await importHmacKey(keyData, true);
    const wrapped = await wrapHmacKey(extractableKey, wrappingKey);
    await chrome.storage.local.set({ [storageKey]: wrapped, [versionKey]: '1' });
    return importHmacKey(keyData, false);
}

/**
 * Encrypt an arbitrary secret string (e.g. an HMAC secret used as raw key
 * material for computeHMAC) with the shared HMAC wrapping key.
 * Unlike wrapHmacKey/unwrapHmacKey (which wrap non-extractable CryptoKey
 * objects), this wraps/unwraps a plain string via AES-GCM so the caller can
 * get the original string back for use with string-based APIs.
 * @param {string} secret - Secret string to encrypt (e.g. base64 key material)
 * @returns {Promise<WrappedHmacKey>} Encrypted envelope
 */
export async function wrapSecretString(secret: string): Promise<WrappedHmacKey> {
    return wrapStringWithKey(secret, await getOrCreateHmacWrappingKey());
}

/**
 * Decrypt a secret string previously encrypted with wrapSecretString.
 * @param {WrappedHmacKey} envelope - Encrypted envelope
 * @returns {Promise<string>} Original secret string
 */
export async function unwrapSecretString(envelope: WrappedHmacKey): Promise<string> {
    return unwrapStringWithKey(envelope, await getOrCreateHmacWrappingKey());
}

/**
 * Type guard for a wrapped secret envelope, shared with wrapped HMAC keys.
 */
export function isWrappedSecretString(data: unknown): data is WrappedHmacKey {
    return isWrappedHmacKey(data);
}

/**
 * Get or create HMAC signature key for privacy consent integrity checks.
 * Uses a dedicated key (separate from getNotificationHmacKey) so that key
 * rotation or compromise in one domain does not affect the other.
 * The key is stored encrypted (wrapped) in chrome.storage.local.
 * @returns {Promise<CryptoKey>} HMAC-SHA256 signing key
 */
export async function getConsentHmacKey(): Promise<CryptoKey> {
    return getOrCreateWrappedHmacKey(CONSENT_HMAC_SIGNATURE_KEY_STORAGE, CONSENT_HMAC_SIGNATURE_KEY_VERSION);
}

/**
 * Get or create HMAC signature key for notification IDs.
 * The key is stored encrypted (wrapped) in chrome.storage.local.
 * @returns {Promise<CryptoKey>} HMAC-SHA256 signing key
 */
export async function getNotificationHmacKey(): Promise<CryptoKey> {
    return getOrCreateWrappedHmacKey(HMAC_SIGNATURE_KEY_STORAGE, HMAC_SIGNATURE_KEY_VERSION);
}

/**
 * Signer for notification ids.
 *
 * base64url because the signature is embedded in a URL-derived id. The key is
 * resolved per call, so a service worker restart that invalidates the unwrapped
 * key does not leave a stale signer behind.
 */
export const notificationHmacSigner: HmacSigner = hmacSignerForKey(getNotificationHmacKey, 'base64url');

/**
 * Signer for the stored privacy consent record.
 *
 * base64url to match the signatures already written to chrome.storage.local —
 * changing the encoding would make an existing consent read as tampered and
 * silently reset it.
 */
export const consentHmacSigner: HmacSigner = hmacSignerForKey(getConsentHmacKey, 'base64url');
