// @layer 1 — Infrastructure (depends on Layer 0 only)
/**
 * storage/apiKeyReencryption.ts
 *
 * API key KEK re-encryption procedure (PBI 2026-11-28-04 split of
 * encryptionSession.ts): moving every canonical API-key ciphertext from the
 * previous KEK to the next one, across both the nested `settings` blob and
 * legacy scattered keys, with read-back verification under the next KEK.
 *
 * No cluster imports: callers (masterPasswordLifecycle) pass both keys via
 * the lazy resolveKeys resolver, so this module stays independent of the
 * session cache state. Public consumers keep importing the
 * encryptionSession.ts facade.
 */
import {
  collectApiKeyTargets,
  planKekTransition,
  ReencryptionAbortedError,
  type TrialDecrypt,
} from './apiKeyTransition.js';
import { API_KEY_FIELD_NAMES } from './apiKeyFields.js';
import { constantTimeCompare, decryptApiKey, encryptApiKey, isEncrypted } from '../crypto/index.js';
import { StorageTransaction } from './storageTransaction.js';
import { ChromeStoragePort, type StoragePort } from './storagePort.js';
import { isPlainRecord } from '../objectUtils.js';

/** Read both API-key placements in one round trip. */
export async function readApiKeyPlacements(
  port: StoragePort,
): Promise<{ nested: Record<string, unknown> | undefined; scattered: Record<string, unknown> }> {
  const stored = await port.get(['settings', ...API_KEY_FIELD_NAMES]);
  const scattered: Record<string, unknown> = {};
  for (const field of API_KEY_FIELD_NAMES) {
    if (Object.prototype.hasOwnProperty.call(stored, field)) {
      scattered[field] = stored[field];
    }
  }
  const settings = stored['settings'];
  return { nested: isPlainRecord(settings) ? settings : undefined, scattered };
}

/**
 * Move every canonical API-key ciphertext from the previous KEK to the next
 * one, across both the nested `settings` blob and legacy scattered keys.
 *
 * Fixed order (adjudicated): read both placements → decrypt everything with
 * the old KEK (abort on the first failure, zero writes) → re-encrypt with the
 * next KEK → delta write → read back and verify under the next KEK. Auth
 * metadata is never touched here; callers update it only after this resolves.
 *
 * Keys resolve lazily so a run with no ciphertext performs one storage read
 * and derives nothing (no PBKDF2, no secret generation).
 */
export async function reencryptApiKeysToKek(options: {
  resolveKeys: () => Promise<{ previous: CryptoKey; next: CryptoKey }>;
  port?: StoragePort;
}): Promise<void> {
  const port: StoragePort = options.port ?? new ChromeStoragePort();
  const { nested, scattered } = await readApiKeyPlacements(port);
  const targets = collectApiKeyTargets(nested, scattered);
  if (!targets.some((t) => isEncrypted(t.value))) {
    return;
  }

  const keys = await options.resolveKeys();
  const trialDecrypt: TrialDecrypt = async (value, key, field) => {
    try {
      return await decryptApiKey(value, key, field);
    } catch {
      return null;
    }
  };
  const plan = await planKekTransition(targets, keys, trialDecrypt);
  if (plan.unrecoverable.length > 0) {
    const fields = [...new Set(plan.unrecoverable.map((u) => u.field))];
    throw new ReencryptionAbortedError(fields);
  }

  const nestedDelta: Record<string, unknown> = {};
  const scatteredDelta: Record<string, unknown> = {};
  for (const item of plan.toReencrypt) {
    const reencrypted = await encryptApiKey(item.plaintext, keys.next, item.field);
    (item.placement === 'nested' ? nestedDelta : scatteredDelta)[item.field] = reencrypted;
  }
  if (Object.keys(nestedDelta).length > 0) {
    // Delta-only write through the transaction (persistReEncrypted precedent):
    // never spread a cached snapshot, and never route EncryptedData objects
    // through writeSettings (its keyProvider resolves before auth metadata
    // exists and would fail closed mid-rotation).
    const tx = new StorageTransaction(port);
    await tx.withLock<Record<string, unknown>>('settings', (current) => ({ ...(current ?? {}), ...nestedDelta }));
  }
  if (Object.keys(scatteredDelta).length > 0) {
    // Single set without per-field withLock: field-level locks would write
    // `<field>_version` CAS records into user-visible storage.
    await port.set(scatteredDelta);
  }
  // Drop the repository cache right after writing (before verification), so a
  // failed read-back never leaves readers on the pre-rotation snapshot.
  const { settingsRepository } = await import('./SettingsRepository.js');
  settingsRepository.clearCache();

  // Durable confirmation under the next KEK before any metadata change.
  const reread = await readApiKeyPlacements(port);
  const byLocation = new Map(
    collectApiKeyTargets(reread.nested, reread.scattered).map((t) => [`${t.placement}:${t.field}`, t.value]),
  );
  for (const item of plan.toReencrypt) {
    const current = byLocation.get(`${item.placement}:${item.field}`);
    const roundTripped = isEncrypted(current)
      ? await trialDecrypt(current, keys.next, item.field)
      : null;
    if (roundTripped === null || !(await constantTimeCompare(roundTripped, item.plaintext))) {
      throw new Error(`REENCRYPT_VERIFY_FAILED: read-back mismatch for field ${item.field}`);
    }
  }
}
