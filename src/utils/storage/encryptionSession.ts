// @layer 1 — Infrastructure (depends on Layer 0 only)
/**
 * storage/encryptionSession.ts — facade.
 *
 * Public entry of the encryption session cluster (PBI 2026-11-28-04 split of
 * the former 1,128-line monolith). Responsibilities now live in sibling
 * modules with a one-way dependency graph (pinned by
 * encryptionSession-cluster-deps.test.ts):
 *
 * - encryptionSessionCore.ts    session KEY cache + key resolution + lock state
 * - masterPasswordLifecycle.ts  set / unlock / change / remove / forgot recovery
 * - anonymousSecretEnvelope.ts  anonymous secret envelope
 * - exportHmacSecret.ts         export HMAC signing secret
 * - apiKeyReencryption.ts       API key KEK re-encryption procedure
 *
 * This facade re-exports the exact public surface the monolith had (pinned by
 * encryptionSession-exports-golden-pin.test.ts) and composes the
 * cache-invalidation entry points that used to touch both halves of the
 * session state. Public consumers keep importing this module (facade decision
 * recorded in the PBI: 13 consumer files unchanged); the cluster siblings
 * must not be imported from outside the storage cluster.
 */

export { ReencryptionAbortedError } from './apiKeyTransition.js';
export { RotationInProgressError } from './rotationLock.js';
export {
  MasterPasswordAlreadySetError,
  PendingRotationMismatchError,
  setMasterPassword,
  unlockWithPassword,
  verifyMasterPasswordWithRehash,
  changeMasterPassword,
  removeMasterPassword,
  recoverForgotMasterPassword,
} from './masterPasswordLifecycle.js';
export {
  getOrCreateEncryptionKey,
  isMasterPasswordEnabled,
  isEncryptionLocked,
  lockSession,
  ENCRYPTION_KEY_MATERIAL_STORAGE_KEYS,
} from './encryptionSessionCore.js';
export { getOrCreateHmacSecret, exportHmacSigner } from './exportHmacSecret.js';

import { clearSessionKeyCache, handleKeyMaterialStorageChange } from './encryptionSessionCore.js';
import { invalidateHmacSecretCache, handleHmacSecretStorageChange } from './exportHmacSecret.js';

/**
 * 暗号化キーのキャッシュをクリアする（テストおよび全データ削除用）
 *
 * Composes both halves of the old monolith state: the session key cache
 * (encryptionSessionCore) and the HMAC secret cache (exportHmacSecret).
 */
export function clearEncryptionKeyCache(): void {
    clearSessionKeyCache();
    invalidateHmacSecretCache();
}

/**
 * Cross-context cache invalidation (PBI 2026-11-25-02):
 * Drops the in-memory KEK / HMAC caches whenever another context (e.g.
 * dashboard Delete All or master-password disable) mutates or removes key
 * material in `chrome.storage.local`, so the service worker never keeps
 * serving a stale pre-delete key while it remains alive.
 */
export function handleEncryptionStorageChange(
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string,
): void {
    handleKeyMaterialStorageChange(changes, areaName);
    handleHmacSecretStorageChange(changes, areaName);
}

let encryptionStorageChangeSubscribed = false;

/** Subscribe once to chrome.storage.onChanged for cross-context key cache invalidation. */
export function ensureEncryptionStorageInvalidationListener(): void {
    if (encryptionStorageChangeSubscribed) return;
    if (typeof chrome === 'undefined' || typeof chrome.storage?.onChanged?.addListener !== 'function') {
        return;
    }
    chrome.storage.onChanged.addListener(handleEncryptionStorageChange);
    encryptionStorageChangeSubscribed = true;
}

ensureEncryptionStorageInvalidationListener();
