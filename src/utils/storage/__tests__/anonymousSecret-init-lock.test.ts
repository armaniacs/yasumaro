/**
 * anonymousSecret-init-lock.test.ts
 *
 * Regression pin for the 2026-12-19 CI flake (masterPasswordReencryptAborted
 * / "Could not decrypt obsidian_api_key"): the dashboard page and the service
 * worker are separate realms, so their module-local Mutex did not serialize
 * first-time anonymous salt+secret creation. Both could generate a pair; the
 * last write won and ciphertext encrypted under the other context's KEK became
 * undecryptable. Both initializers now wait on a Web Lock and re-read storage.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../crypto/cryptoParams.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../crypto/cryptoParams.js')>();
  return {
    ...actual,
    CRYPTO_PARAMS: { ...actual.CRYPTO_PARAMS, PBKDF2_ITERATIONS: 1_000, LEGACY_PBKDF2_ITERATIONS: 100 },
  };
});
vi.mock('../../rateLimiter.js', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ success: true }),
  recordFailedAttempt: vi.fn().mockResolvedValue(undefined),
  resetFailedAttempts: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../authGuard.js', () => ({ isLocked: vi.fn().mockResolvedValue(false) }));

import { getOrCreateEncryptionKey, clearEncryptionKeyCache } from '../encryptionSession.js';
import { ANONYMOUS_SECRET_INIT_LOCK_NAME } from '../anonymousSecretEnvelope.js';
import {
  getOrCreateSecretWrappingKey,
  SECRET_WRAPPING_KEY_INIT_LOCK_NAME,
  setSecretKeyStorageOverride,
  isSecretEnvelope,
} from '../../crypto/secretWrappingKey.js';
import { getWebCrypto } from '../../crypto/primitives.js';
import { installTestSecretKek } from '../../crypto/__tests__/secretKekHelper.js';
import { StorageKeys } from '../types.js';

const SALT_BASE64 = btoa(String.fromCharCode(...new Uint8Array(16).fill(7)));
const SECRET_BASE64 = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)));

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

beforeEach(async () => {
  clearEncryptionKeyCache();
  vi.clearAllMocks();
  await chrome.storage.local.remove([
    StorageKeys.ENCRYPTION_SALT,
    StorageKeys.ENCRYPTION_SECRET,
    StorageKeys.MASTER_PASSWORD_ENABLED,
  ]);
  await chrome.storage.session.remove(StorageKeys.ENCRYPTION_SECRET);
  await installTestSecretKek();
});

describe('anonymous secret initialization lock', () => {
  it('waits for a foreign context initializing the pair and reuses its salt+secret', async () => {
    const entered = deferred();
    const gate = deferred();
    const holder = navigator.locks.request(ANONYMOUS_SECRET_INIT_LOCK_NAME, async () => {
      entered.resolve();
      await gate.promise;
      // The foreign context finishes first: persist its salt + secret pair.
      await chrome.storage.local.set({
        [StorageKeys.ENCRYPTION_SALT]: SALT_BASE64,
        [StorageKeys.ENCRYPTION_SECRET]: SECRET_BASE64,
      });
    });
    await entered.promise;

    let settled = false;
    const pending = getOrCreateEncryptionKey();
    void pending.then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      },
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(settled, 'must queue behind the foreign context instead of generating a rival pair').toBe(false);

    gate.resolve();
    await holder;
    await expect(pending).resolves.toBeDefined();
    const stored = await chrome.storage.local.get([
      StorageKeys.ENCRYPTION_SALT,
      StorageKeys.ENCRYPTION_SECRET,
    ]);
    // Never regenerated: the foreign context's salt is the one in storage.
    expect(stored[StorageKeys.ENCRYPTION_SALT]).toBe(SALT_BASE64);
    expect(stored[StorageKeys.ENCRYPTION_SECRET] === SECRET_BASE64 || isSecretEnvelope(stored[StorageKeys.ENCRYPTION_SECRET])).toBe(
      true,
    );
  });
});

describe('secret wrapping key initialization lock', () => {
  it('waits for a foreign context to persist the KEK and reuses it', async () => {
    let stored: CryptoKey | null = null;
    const puts: CryptoKey[] = [];
    setSecretKeyStorageOverride({
      get: async () => stored,
      put: async (key) => {
        puts.push(key);
        stored = key;
      },
    });
    const holderKey = await getWebCrypto().subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);

    const entered = deferred();
    const gate = deferred();
    const holder = navigator.locks.request(SECRET_WRAPPING_KEY_INIT_LOCK_NAME, async () => {
      entered.resolve();
      await gate.promise;
      stored = holderKey;
    });
    await entered.promise;

    let settled = false;
    const pending = getOrCreateSecretWrappingKey();
    void pending.then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      },
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(settled, 'must queue behind the foreign context instead of creating a rival KEK').toBe(false);

    gate.resolve();
    await holder;
    await expect(pending).resolves.toBe(holderKey);
    expect(puts).toHaveLength(0);
  });
});
