/**
 * encryptionSession-exports-golden-pin.test.ts (PBI 2026-11-28-04)
 *
 * Golden pin for the encryptionSession public surface, written BEFORE the
 * 3-responsibility split (core / masterPasswordLifecycle / anonymousSecretEnvelope
 * / apiKeyReencryption). The facade must keep exporting exactly this symbol set,
 * and the two exports the existing suite did not cover directly
 * (ENCRYPTION_KEY_MATERIAL_STORAGE_KEYS, ensureEncryptionStorageInvalidationListener)
 * get their behavior pinned here. After the split this file must stay green
 * unchanged: that is the byte-identical contract.
 */
import { describe, it, expect, vi } from 'vitest';

import * as encryptionSession from '../encryptionSession.js';

/** Every public export the facade must keep (PBI 2026-11-28-04 golden pin). */
const EXPECTED_EXPORTS: ReadonlyArray<readonly [name: string, kind: 'function' | 'object' | 'class' | 'array']> = [
  ['ReencryptionAbortedError', 'class'],
  ['RotationInProgressError', 'class'],
  ['MasterPasswordAlreadySetError', 'class'],
  ['PendingRotationMismatchError', 'class'],
  ['getOrCreateEncryptionKey', 'function'],
  ['isMasterPasswordEnabled', 'function'],
  ['isEncryptionLocked', 'function'],
  ['setMasterPassword', 'function'],
  ['unlockWithPassword', 'function'],
  ['verifyMasterPasswordWithRehash', 'function'],
  ['lockSession', 'function'],
  ['changeMasterPassword', 'function'],
  ['removeMasterPassword', 'function'],
  ['recoverForgotMasterPassword', 'function'],
  ['clearEncryptionKeyCache', 'function'],
  ['ENCRYPTION_KEY_MATERIAL_STORAGE_KEYS', 'array'],
  ['handleEncryptionStorageChange', 'function'],
  ['ensureEncryptionStorageInvalidationListener', 'function'],
  ['getOrCreateHmacSecret', 'function'],
  ['exportHmacSigner', 'object'],
];

describe('encryptionSession export surface golden pin (PBI 2026-11-28-04)', () => {
  it('exports exactly the pinned symbol set with the pinned kinds', () => {
    const actual = Object.keys(encryptionSession).sort();
    const expected = EXPECTED_EXPORTS.map(([name]) => name).sort();
    expect(actual).toEqual(expected);
  });

  it('keeps the pinned export kinds', () => {
    const mod = encryptionSession as unknown as Record<string, unknown>;
    for (const [name, kind] of EXPECTED_EXPORTS) {
      const value = mod[name];
      expect(value, `export ${name} must exist`).toBeDefined();
      if (kind === 'function') {
        expect(typeof value, `export ${name}`).toBe('function');
      } else if (kind === 'class') {
        expect(typeof value, `export ${name}`).toBe('function');
        expect(value?.toString().startsWith('class'), `export ${name} is a class`).toBe(true);
      } else {
        expect(typeof value, `export ${name}`).toBe('object');
      }
    }
  });

  it('pins the exact ENCRYPTION_KEY_MATERIAL_STORAGE_KEYS contents and order', () => {
    expect([...encryptionSession.ENCRYPTION_KEY_MATERIAL_STORAGE_KEYS]).toEqual([
      'encryption_salt',
      'encryption_secret',
      'master_password_enabled',
      'master_password_salt',
      'master_password_hash',
      'master_password_kdf_iterations',
    ]);
  });

  it('subscribes the storage-change handler exactly once across repeated ensure() calls', async () => {
    // Evaluate a fresh module instance with chrome fully available so the
    // module-load subscription side effect runs inside this test (static
    // imports may be evaluated before the environment is ready).
    vi.resetModules();
    const addListener = chrome.storage.onChanged.addListener as ReturnType<typeof vi.fn>;
    const callsBefore = addListener.mock.calls.length;
    const fresh = (await import('../encryptionSession.js')) as typeof encryptionSession;

    // Module evaluation subscribed exactly once, passing its own handler.
    const callsAfterLoad = addListener.mock.calls.length - callsBefore;
    expect(callsAfterLoad).toBe(1);
    expect(addListener.mock.calls[callsBefore]?.[0]).toBe(fresh.handleEncryptionStorageChange);

    fresh.ensureEncryptionStorageInvalidationListener();
    fresh.ensureEncryptionStorageInvalidationListener();
    // Idempotent: repeated ensure() calls must not add listeners.
    expect(addListener.mock.calls.length).toBe(callsBefore + callsAfterLoad);
  });
});
