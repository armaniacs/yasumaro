// @layer 1 — Infrastructure (depends on Layer 0 only)
/**
 * storage/encryptionSessionCore.ts
 *
 * Cluster core of the encryption session (PBI 2026-11-28-04 split of
 * encryptionSession.ts). Owns the session KEY cache state (cached KEK,
 * cached master password, master-password-required flag) plus the key
 * resolution and lock/unlock state operations built on it:
 *
 * - getOrCreateEncryptionKey (the session key dispatcher)
 * - lock/unlock state operations (lockSession, isEncryptionLocked, isMasterPasswordEnabled)
 * - withPreservedSessionCache (the rotation order contract)
 *
 * The masterPasswordLifecycle / anonymousSecretEnvelope / apiKeyReencryption
 * modules import THIS module one-way; this module never imports them (the
 * anonymous key branch resolves through the registerAnonymousKeyResolver
 * seam instead, keeping the dependency graph acyclic). Public consumers keep
 * importing the encryptionSession.ts facade.
 */
import { logWarn } from '../logger/api.js';
import { deriveKey, base64ToBytes, ENVELOPE_ITERATIONS } from '../crypto/index.js';
import { assertValidStoredKdfIterations } from '../crypto/primitives.js';
import { StorageKeys } from './types.js';
import { isLocked as authGuardIsLocked } from './authGuard.js';

// ============================================================================
// Module-private session state (key cache half of the old 4-var block; the
// HMAC secret cache moved to anonymousSecretEnvelope.ts)
// ============================================================================

let cachedEncryptionKey: CryptoKey | null = null;
let cachedMasterPassword: string | null = null; // セッション中のマスターパスワードキャッシュ
let isMasterPasswordRequired = false; // マスターパスワードが設定済みかどうか

/**
 * The anonymous-secret-envelope module registers its key resolver here at
 * load time (dependency inversion): getOrCreateEncryptionKey's no-master-
 * password branch needs it, while the core must not import the envelope
 * module (one-way cluster dependency, pinned by encryptionSession-cluster-deps).
 */
type AnonymousKeyResolver = () => Promise<CryptoKey>;
let resolveAnonymousKey: AnonymousKeyResolver | null = null;

/** @clusterInternal Register the anonymous (no master password) key resolver. */
export function registerAnonymousKeyResolver(fn: AnonymousKeyResolver): void {
  resolveAnonymousKey = fn;
}

// ============================================================================
// @clusterInternal state accessors (sibling modules mutate these in the exact
// sequence the monolith used; the facade does not re-export them)
// ============================================================================

/** @clusterInternal */
export function getCachedEncryptionKey(): CryptoKey | null {
  return cachedEncryptionKey;
}
/** @clusterInternal */
export function setCachedEncryptionKey(key: CryptoKey | null): void {
  cachedEncryptionKey = key;
}
/** @clusterInternal */
export function getCachedMasterPassword(): string | null {
  return cachedMasterPassword;
}
/** @clusterInternal */
export function setCachedMasterPassword(password: string | null): void {
  cachedMasterPassword = password;
}
/** @clusterInternal */
export function getIsMasterPasswordRequired(): boolean {
  return isMasterPasswordRequired;
}
/** @clusterInternal */
export function setIsMasterPasswordRequired(required: boolean): void {
  isMasterPasswordRequired = required;
}

// ============================================================================
// Helpers
// ============================================================================

/** Rejects tampered stored iterations, logging the (non-secret) value. */
export function validateStoredIterations(value: unknown): number | undefined {
    try {
        return assertValidStoredKdfIterations(value);
    } catch (error) {
        logWarn('Stored master password KDF iterations out of bounds', { iterations: String(value) }, undefined, 'storage/encryptionSession.ts');
        throw error;
    }
}

/**
 * パスワードから暗号化キーを導出する（PBKDF2、extensionIdなし）
 * マスターパスワード方式専用
 * VULN-019 fix: uses stored iteration count with fallback to legacy
 */
export async function deriveKeyFromPassword(password: string, salt: Uint8Array, iterations?: number): Promise<CryptoKey> {
    // VULN-019 fix: use stored iteration count or ENVELOPE_ITERATIONS for new setups.
    // An explicit iterations argument wins: callers deriving a *new* KEK before
    // its metadata is persisted must not read the still-old stored count.
    // Skip the storage read entirely then — every rotation caller passes it.
    const storedIterations = iterations === undefined
        ? validateStoredIterations(
            (await chrome.storage.local.get([StorageKeys.MASTER_PASSWORD_KDF_ITERATIONS]))[
                StorageKeys.MASTER_PASSWORD_KDF_ITERATIONS
            ]
        )
        : undefined;
    const iterationsToUse = iterations ?? storedIterations ?? ENVELOPE_ITERATIONS;
    // The importKey/deriveKey PBKDF2 boilerplate lives once in the shared
    // primitive (PBI 10): SHA-256 hash, AES-GCM 256-bit KEK, and the
    // encrypt/decrypt usages are identical to the inline block this replaced,
    // so the derived key is byte-identical for the same password, salt, and
    // iteration count (pinned by encryptionSession-kdf-delegation-pin).
    return deriveKey(password, salt, iterationsToUse);
}

/**
 * マスターパスワードからキーを導出する（マスターパスワード方式専用の分岐）。
 * @throws {Error} マスターパスワード未入力、またはsaltが破損している場合
 */
async function deriveKeyFromMasterPassword(passwordSaltBase64: string | undefined): Promise<CryptoKey> {
    // Module-var mutation: marks the session state as master-password protected
    // for the rest of the session. isEncryptionLocked() reads this flag together
    // with MASTER_PASSWORD_ENABLED and the cached password, so flipping it here
    // (before the throw below) is what turns a restart without a cached password
    // into a lock after the first key-derivation attempt.
    isMasterPasswordRequired = true;

    if (!cachedMasterPassword) {
        throw new Error('ENCRYPTION_LOCKED: Master password required');
    }
    if (!passwordSaltBase64) {
        throw new Error('CORRUPTION: Master password salt missing');
    }

    const passwordSalt = base64ToBytes(passwordSaltBase64);
    // PBKDF2キー導出を直接使用（マスターパスワードベース）
    // セッションタイムアウトチェックを開始（まだ開始していない場合）
    // Note: Session timeoutはchrome.alarms APIに移行済み（sessionAlarmsManager.ts）
    return deriveKeyFromPassword(cachedMasterPassword, passwordSalt);
}

// ============================================================================
// Public interface
// ============================================================================

/**
 * 暗号化キーを取得または作成する
 *
 * 【セキュリティ修正】マスターパスワードが設定されている場合、マスターパスワードからキーを導出
 * マスターパスワード未設定の場合は従来の方式でマイグレーション準備
 *
 * @returns {Promise<CryptoKey>} 導出された暗号化キー
 * @throws {Error} ロックされている場合（IS_LOCKED=true。キャッシュの有無に依存せず先頭で検査する）
 */
export async function getOrCreateEncryptionKey(): Promise<CryptoKey> {
    // VULN-017 fix (PBI 2026-10-18-20): the IS_LOCKED check sits at the top so
    // it runs in every cache state. It used to live inside
    // `if (cachedEncryptionKey)`, so the residual state left by
    // unlockWithPassword / changeMasterPassword (cachedMasterPassword kept,
    // cachedEncryptionKey null) skipped the check entirely and re-derived the
    // key from the cached password after auto-lock. authGuard.isLocked stays
    // the only seam reading storage.local for the lock state, and it returns
    // false when MASTER_PASSWORD_ENABLED is unset, so users without a master
    // password are never blocked here. During set / change rotations this
    // check passes legitimately: set resolves the previous key before the
    // metadata write (MASTER_PASSWORD_ENABLED still unset), and change's
    // unlockWithPassword has already written IS_LOCKED=false. If auto-lock
    // fires mid-rotation the rotation aborts fail-closed instead of
    // bypassing the lock: withPreservedSessionCache restores the pre-call
    // session and the pending-salt anchor survives for resume.
    if (await authGuardIsLocked()) {
        cachedEncryptionKey = null;
        cachedMasterPassword = null;
        throw new Error('ENCRYPTION_LOCKED: Session is locked');
    }

    if (cachedEncryptionKey) {
        return cachedEncryptionKey;
    }

    // マスターパスワード設定状態を確認
    const result = await chrome.storage.local.get([
        StorageKeys.MASTER_PASSWORD_ENABLED,
        StorageKeys.MASTER_PASSWORD_SALT,
    ]);

    const masterPasswordEnabled = result[StorageKeys.MASTER_PASSWORD_ENABLED] as boolean;

    if (masterPasswordEnabled) {
        cachedEncryptionKey = await deriveKeyFromMasterPassword(result[StorageKeys.MASTER_PASSWORD_SALT] as string | undefined);
        return cachedEncryptionKey;
    }

    if (!resolveAnonymousKey) {
        // Unreachable through the facade (anonymousSecretEnvelope registers at
        // load time); fail loud instead of silently regenerating key material.
        throw new Error('ENCRYPTION_UNAVAILABLE: anonymous key resolver not registered');
    }
    return resolveAnonymousKey();
}

/**
 * マスターパスワードが設定されているか確認
 * @returns {Promise<boolean>} マスターパスワードが設定済みの場合true
 */
export async function isMasterPasswordEnabled(): Promise<boolean> {
    const result = await chrome.storage.local.get(StorageKeys.MASTER_PASSWORD_ENABLED);
    return Boolean(result[StorageKeys.MASTER_PASSWORD_ENABLED]);
}

/**
 * 暗号化がロックされているか確認（マスターパスワード未入力）
 * @returns {Promise<boolean>} ロックされている場合true
 */
export async function isEncryptionLocked(): Promise<boolean> {
    const enabled = await isMasterPasswordEnabled();
    return isMasterPasswordRequired && enabled && !cachedMasterPassword;
}

/**
 * セッションをロックする（マスターパスワードキャッシュをクリア）
 */
export async function lockSession(): Promise<void> {
    cachedMasterPassword = null;
    cachedEncryptionKey = null;
    await chrome.storage.local.set({ [StorageKeys.IS_LOCKED]: true });
}

/**
 * Run fn, restoring the session key cache if it throws. Key resolution
 * during rotation (notably the anonymous KEK) populates the module cache as
 * a side effect; on abort the pre-call session must stand, otherwise the next
 * reader silently uses the wrong KEK. Success paths set their final cache
 * state explicitly after this returns.
 */
export async function withPreservedSessionCache<T>(fn: () => Promise<T>): Promise<T> {
  const savedPassword = cachedMasterPassword;
  const savedKey = cachedEncryptionKey;
  try {
    return await fn();
  } catch (e) {
    cachedMasterPassword = savedPassword;
    cachedEncryptionKey = savedKey;
    throw e;
  }
}

/**
 * @clusterInternal Clear the key-cache half of the old clearEncryptionKeyCache
 * (the facade composes this with the HMAC secret cache clear so the public
 * behavior is unchanged).
 */
export function clearSessionKeyCache(): void {
    cachedEncryptionKey = null;
    cachedMasterPassword = null;
    isMasterPasswordRequired = false;
}

/** Storage keys whose mutation or removal invalidates the in-memory KEK cache. */
export const ENCRYPTION_KEY_MATERIAL_STORAGE_KEYS = [
    StorageKeys.ENCRYPTION_SALT,
    StorageKeys.ENCRYPTION_SECRET,
    StorageKeys.MASTER_PASSWORD_ENABLED,
    StorageKeys.MASTER_PASSWORD_SALT,
    StorageKeys.MASTER_PASSWORD_HASH,
    StorageKeys.MASTER_PASSWORD_KDF_ITERATIONS,
] as const;

/**
 * @clusterInternal Key-material half of the old handleEncryptionStorageChange
 * (the facade composes this with the HMAC secret half so the public behavior
 * is unchanged).
 */
export function handleKeyMaterialStorageChange(
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string,
): void {
    if (areaName !== 'local') return;

    const keyMaterialChanged = ENCRYPTION_KEY_MATERIAL_STORAGE_KEYS.some((key) =>
        Object.prototype.hasOwnProperty.call(changes, key),
    );
    if (keyMaterialChanged) {
        cachedEncryptionKey = null;
        const mpChange = changes[StorageKeys.MASTER_PASSWORD_ENABLED];
        if (mpChange && !mpChange.newValue) {
            cachedMasterPassword = null;
            isMasterPasswordRequired = false;
        }
    }
}
