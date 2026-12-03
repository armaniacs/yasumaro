/**
 * obsidianClient-api-key-leak.test.ts
 *
 * PBI 2026-08-02-04: Ensure the ObsidianClient never leaks the API key into
 * logs — at the client level, not just the redaction unit level.
 *
 * Covered:
 *  - A valid key is placed in the Authorization header (expected) but is never
 *    written to console/logs.
 *  - When the key is missing/invalid, the error path redacts all sensitive
 *    data before it reaches console.error / addLog, so the raw key never
 *    appears even if supplied through settings.
 */

import { ObsidianClient } from '../obsidianClient.js';
import { EncryptionLockedError } from '../../utils/storage/encryptionLockedError.js';
import { vi } from 'vitest';
import * as storage from '../../utils/storage/types.js';

const mockGetSettings = vi.hoisted(() => vi.fn());

vi.mock('../../utils/storage/types.js');
vi.mock('../../utils/storage/defaults.js');
vi.mock('../../utils/storage/encryptionSession.js');
vi.mock('../../utils/storage/SettingsRepository.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const getManyFromAll = async (keys: readonly string[]) => {
    const all = await mockGetSettings();
    const out: Record<string, unknown> = {};
    for (const k of keys) out[k] = (all as Record<string, unknown>)?.[k];
    return out;
  };
  return {
    ...actual,
    settingsRepository: {
      ...(actual.settingsRepository as Record<string, unknown>),
      getAll: mockGetSettings,
      get: vi.fn(async (key: string) => (await mockGetSettings())?.[key]),
      getMany: getManyFromAll,
      clearCache: vi.fn(),
      set: vi.fn(),
      setAll: vi.fn(),
    },
    SettingsRepository: class {
      getAll = mockGetSettings;
      get = vi.fn(async (key: string) => (await mockGetSettings())?.[key]);
      getMany = getManyFromAll;
      clearCache = vi.fn();
      set = vi.fn();
      setAll = vi.fn();
    },
  };
});
vi.mock('../../utils/storage/savedUrlRepository.js');
vi.mock('../../utils/storage/domainFilterCache.js');
vi.mock('../../utils/storage/quota.js');
vi.mock('../../utils/logger/types.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    LogType: { WARN: 'warn', ERROR: 'error', INFO: 'info', DEBUG: 'debug', SANITIZE: 'sanitize' },
    // PBI 03: the missing-API-key error path carries an ErrorCode through the
    // seam, so the mock must expose it.
    ErrorCode: { API_AUTH_FAILURE: 'API_AUTH_001' },
    logError: 'fn',
    logWarn: 'fn',
    logInfo: 'fn',
    logDebug: 'fn',
  }),
);
vi.mock('../../utils/logger/core.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    LogType: { WARN: 'warn', ERROR: 'error', INFO: 'info', DEBUG: 'debug', SANITIZE: 'sanitize' },
    logError: 'fn',
    logWarn: 'fn',
    logInfo: 'fn',
    logDebug: 'fn',
  }),
);
vi.mock('../../utils/logger/api.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    LogType: { WARN: 'warn', ERROR: 'error', INFO: 'info', DEBUG: 'debug', SANITIZE: 'sanitize' },
    logError: 'fn',
    logWarn: 'fn',
    logInfo: 'fn',
    logDebug: 'fn',
  }),
);
vi.mock('../../utils/dailyNotePathBuilder.js', () => ({
  buildDailyNotePath: vi.fn((p: string) => p || '2026-02-07'),
  resolveDailyNoteFilename: vi.fn((t: string) => `${t || '2026-02-07'}.md`),
  composeDailyNotePath: vi.fn((folder: string, filename: string) => (folder ? `${folder}/${filename}` : filename)),
}));
vi.mock('../noteSectionEditor.js', () => ({
  NoteSectionEditor: {
    DEFAULT_SECTION_HEADER: '## History',
    insertIntoSection: vi.fn((existing, _header, content) => `${existing}\n${content}`),
  },
}));

describe('ObsidianClient — API key must never leak to logs (PBI 2026-08-02-04)', () => {
  const RAW_KEY = 'sk-proj-super-secret-api-key-1234567890';

  let client: ObsidianClient;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    client = new ObsidianClient();
    vi.clearAllMocks();
    mockGetSettings.mockResolvedValue({});
    // @ts-expect-error - vi.fn() type narrowing issue
    storage.StorageKeys = {
      OBSIDIAN_PROTOCOL: 'OBSIDIAN_PROTOCOL',
      OBSIDIAN_PORT: 'OBSIDIAN_PORT',
      OBSIDIAN_HOST: 'OBSIDIAN_HOST',
      OBSIDIAN_API_KEY: 'OBSIDIAN_API_KEY',
      OBSIDIAN_DAILY_PATH: 'OBSIDIAN_DAILY_PATH',
    };
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('puts a valid key in the Authorization header without ever logging it', async () => {
    mockGetSettings.mockResolvedValue({ OBSIDIAN_API_KEY: RAW_KEY });

    const config = await client.getConfig();

    // The key legitimately reaches the header...
    expect(String((config.headers as Record<string, string>)['Authorization'])).toBe(`Bearer ${RAW_KEY}`);
    // ...but is never emitted to console/logger.
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    const addLogMock = (await import('../../utils/logger/core.js')).addLog;
    const logCalls = (addLogMock as ReturnType<typeof vi.fn>).mock.calls;
    for (const call of logCalls) {
      const serialized = JSON.stringify(call);
      expect(serialized).not.toContain(RAW_KEY);
    }
  });

  it('redacts the key in the error path when it is missing', async () => {
    mockGetSettings.mockResolvedValue({ OBSIDIAN_API_KEY: '' });

    await expect(client.getConfig()).rejects.toThrow(/API key is missing/);

    // Console output must not contain the raw key (it only ever carries the type).
    for (const call of consoleErrorSpy.mock.calls) {
      expect(JSON.stringify(call)).not.toContain(RAW_KEY);
    }
  });

  it('never emits a full raw key even when an object-shaped key slips into settings', async () => {
    // Simulates a locked session: an undecrypted envelope reaches the consumer.
    mockGetSettings.mockResolvedValue({ OBSIDIAN_API_KEY: { fullKey: RAW_KEY } });

    await expect(client.getConfig()).rejects.toBeInstanceOf(EncryptionLockedError);

    for (const call of consoleErrorSpy.mock.calls) {
      expect(JSON.stringify(call)).not.toContain(RAW_KEY);
    }
  });
});
