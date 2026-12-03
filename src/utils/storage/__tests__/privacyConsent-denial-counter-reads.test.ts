/**
 * privacyConsent-denial-counter-reads.test.ts (PBI 2026-12-03-10)
 *
 * Table test for the typed read helper behind getConsentDeniedCount /
 * getLastConsentDenialTime: the two functions used to duplicate the
 * try / get / catch / log / return-default footwork; they now share one
 * helper. The fail-open contract (PBI 14) is pinned per case:
 * unset -> 0 / null, numeric -> the stored number, storage failure ->
 * the default plus a STORAGE_READ_FAILURE log.
 */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { getConsentDeniedCount, getLastConsentDenialTime } from '../privacyConsent.js';
import { StorageKeys } from '../types.js';

vi.mock('../../logger/types.js', async () =>
  (await import('../../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logInfo: 'asyncNoop',
    logWarn: 'asyncNoop',
    logError: 'asyncNoop',
    ErrorCode: { STORAGE_READ_FAILURE: 'STORAGE_READ_FAILURE' },
  }),
);
vi.mock('../../logger/core.js', async () =>
  (await import('../../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logInfo: 'asyncNoop',
    logWarn: 'asyncNoop',
    logError: 'asyncNoop',
    ErrorCode: { STORAGE_READ_FAILURE: 'STORAGE_READ_FAILURE' },
  }),
);
vi.mock('../../logger/api.js', async () =>
  (await import('../../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logInfo: 'asyncNoop',
    logWarn: 'asyncNoop',
    logError: 'asyncNoop',
    ErrorCode: { STORAGE_READ_FAILURE: 'STORAGE_READ_FAILURE' },
  }),
);

const loggerApi = await import('../../logger/api.js');

describe('consent denial counter reads (shared fail-open helper)', () => {
  const originalGet = chrome.storage.local.get;

  beforeEach(async () => {
    await chrome.storage.local.clear();
  });

  afterEach(() => {
    chrome.storage.local.get = originalGet;
    vi.restoreAllMocks();
  });

  it.each([
    ['getConsentDeniedCount', () => getConsentDeniedCount(), 0],
    ['getLastConsentDenialTime', () => getLastConsentDenialTime(), null],
  ])('%s returns the default when the key is unset', async (_name, read, expected) => {
    expect(await read()).toBe(expected);
  });

  it.each([
    ['getConsentDeniedCount', () => getConsentDeniedCount(), StorageKeys.PRIVACY_CONSENT_DENIED_COUNT, 2],
    ['getLastConsentDenialTime', () => getLastConsentDenialTime(), StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME, 1700000000000],
  ])('%s returns the stored numeric value', async (_name, read, key, stored) => {
    await chrome.storage.local.set({ [key]: stored });
    expect(await read()).toBe(stored);
  });

  it.each([
    ['getConsentDeniedCount', () => getConsentDeniedCount(), 0],
    ['getLastConsentDenialTime', () => getLastConsentDenialTime(), null],
  ])('%s fail-opens to the default when storage.get rejects', async (_name, read, expected) => {
    chrome.storage.local.get = vi.fn(() => Promise.reject(new Error('storage unavailable'))) as typeof chrome.storage.local.get;
    expect(await read()).toBe(expected);
    expect(loggerApi.logError).toHaveBeenCalled();
  });
});
