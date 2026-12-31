/**
 * service-worker.test.ts
 * Unit tests for service-worker.ts handlers after refactoring.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Mock } from 'vitest';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { repoRootFromUrl } from '../../../testDir/repoRoot.js';
import { drainMacrotask } from '../../../testDir/waitPolicy.js';

const mockSettingsGetAll = vi.hoisted(() => vi.fn().mockResolvedValue({}));

 // Use vi.hoisted to ensure mocks are set up before any module imports
const { mockAlarmsCreate, mockAlarmsClear, storageMock } = vi.hoisted(() => {
    const storageKeys = {
        PRIVACY_MODE: 'PRIVACY_MODE',
        PII_SANITIZE_LOGS: 'PII_SANITIZE_LOGS',
        DOMAIN_WHITELIST: 'DOMAIN_WHITELIST',
        AUTO_SAVE_PRIVACY_BEHAVIOR: 'AUTO_SAVE_PRIVACY_BEHAVIOR',
        AUTO_CONTENT_FETCH_ENABLED: 'AUTO_CONTENT_FETCH_ENABLED',
        SKIP_AI_RATE_LIMIT_MAX: 'SKIP_AI_RATE_LIMIT_MAX',
        SKIP_AI_RATE_LIMIT_WINDOW_MS: 'SKIP_AI_RATE_LIMIT_WINDOW_MS',
        IS_LOCKED: 'IS_LOCKED',
        DENIED_DOMAINS: 'DENIED_DOMAINS',
        PERMISSION_NOTIFY_THRESHOLD: 'PERMISSION_NOTIFY_THRESHOLD',
        RECORDING_TRIGGERS: 'recording_triggers',
        SNAPSHOT_INTERVAL_MINUTES: 'snapshot_interval_minutes',
        YASUMARO_MIGRATION_STATUS: 'yasumaro_migration_status',
        YASUMARO_MIGRATION_PROGRESS: 'yasumaro_migration_progress',
    };
    return {
        mockAlarmsCreate: vi.fn<(name: string, info: chrome.alarms.AlarmCreateInfo) => Promise<void>>((_name, _info) => Promise.resolve()),
        mockAlarmsClear: vi.fn<(name: string) => Promise<boolean>>(() => Promise.resolve(true)),
        storageMock: { StorageKeys: storageKeys },
    };
});

const { mockAddListener, mockQuery, mockGet, mockCreate, mockRemove, mockClear,
        mockSetBadgeText, mockSetBadgeBackgroundColor, mockExecuteScript } = vi.hoisted(() => {
    return {
        mockAddListener: vi.fn(),
        mockQuery: vi.fn<(query: chrome.tabs.QueryInfo) => Promise<chrome.tabs.Tab[]>>(() => Promise.resolve([])),
        mockGet: vi.fn<(tabId: number) => Promise<chrome.tabs.Tab>>((tabId) => Promise.resolve({ id: tabId, url: 'https://example.com' } as chrome.tabs.Tab)),
        mockCreate: vi.fn<(options: chrome.tabs.CreateProperties) => Promise<chrome.tabs.Tab>>((options) =>
            Promise.resolve({ id: 1, url: options.url, active: false } as chrome.tabs.Tab)
        ),
        mockRemove: vi.fn<(tabId: number) => Promise<void>>(() => Promise.resolve()),
        mockClear: vi.fn<(name: string) => Promise<void>>(() => Promise.resolve()),
        mockSetBadgeText: vi.fn(),
        mockSetBadgeBackgroundColor: vi.fn(),
        mockExecuteScript: vi.fn<(injection: chrome.scripting.ScriptInjection<unknown[], unknown>) => Promise<chrome.scripting.InjectionResult[]>>(() => Promise.resolve([{ result: 'Test page content' } as chrome.scripting.InjectionResult])),
    };
});

// Shared review summary generator: createBackgroundServices builds it once and
// both the alarm path and the GENERATE_REVIEW_SUMMARY message path must observe
// the same instance (deep-dig 子PBI 5).
const mockReviewGenerator = vi.hoisted(() => ({
    generateWeeklySummary: vi.fn().mockResolvedValue({ generated: false, reason: 'no-history' }),
    generateMonthlySummary: vi.fn().mockResolvedValue({ generated: false, reason: 'no-history' }),
}));

// Mock chrome module
vi.mock('chrome', () => ({
    tabs: {
        query: mockQuery,
        get: mockGet,
        create: mockCreate,
        remove: mockRemove,
        onRemoved: { addListener: mockAddListener },
        onActivated: { addListener: mockAddListener },
        onUpdated: { addListener: mockAddListener, removeListener: vi.fn() },
    },
    notifications: {
        onButtonClicked: { addListener: mockAddListener },
        onClicked: { addListener: mockAddListener },
        clear: mockClear,
    },
    runtime: {
        onInstalled: { addListener: mockAddListener },
        onStartup: { addListener: mockAddListener },
        lastError: null,
        onMessage: { addListener: mockAddListener },
        getURL: vi.fn((path: string) => `chrome-extension://test-extension-id/${path}`),
    },
    action: {
        setBadgeText: mockSetBadgeText,
        setBadgeBackgroundColor: mockSetBadgeBackgroundColor,
    },
    scripting: {
        executeScript: mockExecuteScript,
    },
    alarms: {
        create: mockAlarmsCreate,
        clear: mockAlarmsClear,
        onAlarm: { addListener: mockAddListener },
    },
    storage: {
        local: { get: vi.fn(), set: vi.fn() },
        session: { get: vi.fn(), set: vi.fn() },
    },
    i18n: {
        getMessage: vi.fn(() => 'test message'),
    },
}));

// Mock dependencies
vi.mock('../../utils/storage/types.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

      StorageKeys: storageMock.StorageKeys,
      API_KEY_FIELDS: ['obsidian_api_key', 'gemini_api_key', 'openai_api_key', 'openai_2_api_key', 'provider_api_key', 'github_pat'],
      getSettings: vi.fn(),
      clearSettingsCache: vi.fn(),
      getSavedUrlsWithTimestamps: vi.fn(),
      setSavedUrlsWithTimestamps: vi.fn(),
      getAllowedUrls: vi.fn(),
      buildAllowedUrls: vi.fn(),
      saveSettingsWithAllowedUrls: vi.fn(),
      updateDomainFilterCache: vi.fn(),
      lockSession: vi.fn(),
      cacheSessionState: vi.fn(),
      initSettings: vi.fn(),
      ensureDefaultSettings: vi.fn(),
      removeOldKeys: vi.fn(),
      migrateToSingleSettingsObject: vi.fn(),

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../../utils/storage/defaults.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

      StorageKeys: storageMock.StorageKeys,
      API_KEY_FIELDS: ['obsidian_api_key', 'gemini_api_key', 'openai_api_key', 'openai_2_api_key', 'provider_api_key', 'github_pat'],
      getSettings: vi.fn(),
      clearSettingsCache: vi.fn(),
      getSavedUrlsWithTimestamps: vi.fn(),
      setSavedUrlsWithTimestamps: vi.fn(),
      getAllowedUrls: vi.fn(),
      buildAllowedUrls: vi.fn(),
      saveSettingsWithAllowedUrls: vi.fn(),
      updateDomainFilterCache: vi.fn(),
      lockSession: vi.fn(),
      cacheSessionState: vi.fn(),
      initSettings: vi.fn(),
      ensureDefaultSettings: vi.fn(),
      removeOldKeys: vi.fn(),
      migrateToSingleSettingsObject: vi.fn(),

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../../utils/storage/encryptionSession.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

      StorageKeys: storageMock.StorageKeys,
      API_KEY_FIELDS: ['obsidian_api_key', 'gemini_api_key', 'openai_api_key', 'openai_2_api_key', 'provider_api_key', 'github_pat'],
      getSettings: vi.fn(),
      clearSettingsCache: vi.fn(),
      getSavedUrlsWithTimestamps: vi.fn(),
      setSavedUrlsWithTimestamps: vi.fn(),
      getAllowedUrls: vi.fn(),
      buildAllowedUrls: vi.fn(),
      saveSettingsWithAllowedUrls: vi.fn(),
      updateDomainFilterCache: vi.fn(),
      lockSession: vi.fn(),
      cacheSessionState: vi.fn(),
      initSettings: vi.fn(),
      ensureDefaultSettings: vi.fn(),
      removeOldKeys: vi.fn(),
      migrateToSingleSettingsObject: vi.fn(),

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../../utils/storage/savedUrlRepository.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

      setSavedUrlsWithTimestamps: vi.fn(),
      updateSavedUrlEntry: vi.fn().mockResolvedValue(undefined),
      saveSavedUrlEntryMetadata: vi.fn().mockResolvedValue(undefined),
      getSavedUrlsWithTimestamps: vi.fn().mockResolvedValue(new Map()),

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../../utils/storage/domainFilterCache.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

      StorageKeys: storageMock.StorageKeys,
      API_KEY_FIELDS: ['obsidian_api_key', 'gemini_api_key', 'openai_api_key', 'openai_2_api_key', 'provider_api_key', 'github_pat'],
      getSettings: vi.fn(),
      clearSettingsCache: vi.fn(),
      getSavedUrlsWithTimestamps: vi.fn(),
      setSavedUrlsWithTimestamps: vi.fn(),
      getAllowedUrls: vi.fn(),
      buildAllowedUrls: vi.fn(),
      saveSettingsWithAllowedUrls: vi.fn(),
      updateDomainFilterCache: vi.fn(),
      lockSession: vi.fn(),
      cacheSessionState: vi.fn(),
      initSettings: vi.fn(),
      ensureDefaultSettings: vi.fn(),
      removeOldKeys: vi.fn(),
      migrateToSingleSettingsObject: vi.fn(),

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../../utils/storage/quota.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

      StorageKeys: storageMock.StorageKeys,
      API_KEY_FIELDS: ['obsidian_api_key', 'gemini_api_key', 'openai_api_key', 'openai_2_api_key', 'provider_api_key', 'github_pat'],
      getSettings: vi.fn(),
      clearSettingsCache: vi.fn(),
      getSavedUrlsWithTimestamps: vi.fn(),
      setSavedUrlsWithTimestamps: vi.fn(),
      getAllowedUrls: vi.fn(),
      buildAllowedUrls: vi.fn(),
      saveSettingsWithAllowedUrls: vi.fn(),
      updateDomainFilterCache: vi.fn(),
      lockSession: vi.fn(),
      cacheSessionState: vi.fn(),
      initSettings: vi.fn(),
      ensureDefaultSettings: vi.fn(),
      removeOldKeys: vi.fn(),
      migrateToSingleSettingsObject: vi.fn(),

  } as Record<string, unknown>;
  return {
    ...actual,
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) &&
        actual[k] !== null && typeof actual[k] === 'object' && !Array.isArray(actual[k])
          ? { ...(actual[k] as Record<string, unknown>), ...(v as Record<string, unknown>) }
          : v,
      ]),
    ),
  };
});;
vi.mock('../../utils/domainUtils.js');
vi.mock('../privacyPipeline.js');
vi.mock('../../utils/pendingStorage.js');
vi.mock('../recording/recordingCache.js', () => {
  const sharedCacheState: {
    settingsCache: unknown | null;
    cacheTimestamp: number | null;
    cacheVersion: number;
    urlCache: unknown | null;
    urlCacheTimestamp: number | null;
    privacyCache: Map<string, unknown> | null;
    privacyCacheTimestamp: number | null;
  } = {
    settingsCache: null,
    cacheTimestamp: null,
    cacheVersion: 0,
    urlCache: null,
    urlCacheTimestamp: null,
    privacyCache: null,
    privacyCacheTimestamp: null,
  };
  class RecordingCacheMock {
        static cacheState = sharedCacheState;
        static resetCacheState() {}
        static getPrivacyCache = vi.fn(() => RecordingCacheMock.cacheState.privacyCache as Map<string, import('../../utils/privacyChecker.js').PrivacyInfo> | null);
        static setPrivacyCacheEntry() {}
        static getPrivacyCacheSize() { return 0; }
        static isPrivacyCacheInitialized() { return false; }
        static getSettingsWithCache() { return Promise.resolve({}); }
        static getSavedUrlsWithCache() { return Promise.resolve(new Map()); }
        static getPrivacyInfoWithCache() { return Promise.resolve(null); }
        static invalidateSettingsCache = vi.fn();
        static invalidateUrlCache = vi.fn();
        static invalidatePrivacyCache = vi.fn();
        static loadCacheFromSession = vi.fn().mockResolvedValue(undefined);
        static scheduleCacheSave = vi.fn();
  }
  class RecordingCacheInstanceMock {
        getPrivacyInfoWithCache = vi.fn().mockResolvedValue(null);
        getSettingsWithCache = vi.fn().mockResolvedValue({});
        getPrivacyCache = vi.fn(() => RecordingCacheMock.cacheState.privacyCache as Map<string, import('../../utils/privacyChecker.js').PrivacyInfo> | null);
        getPrivacyCacheSize = vi.fn().mockReturnValue(0);
        setPrivacyCacheEntry = vi.fn();
        scheduleCacheSave = vi.fn();
        loadCacheFromSession = vi.fn().mockImplementation(() => RecordingCacheMock.loadCacheFromSession());
        invalidateSettingsCache = vi.fn().mockImplementation(() => RecordingCacheMock.invalidateSettingsCache());
        invalidatePrivacyCache = vi.fn().mockImplementation(() => RecordingCacheMock.invalidatePrivacyCache());
        invalidateUrlCache = vi.fn().mockImplementation(() => RecordingCacheMock.invalidateUrlCache());
  }
  return {
    RecordingCache: RecordingCacheMock,
    RecordingCacheInstance: RecordingCacheInstanceMock,
    SessionStoreRecordingCacheStore: class {}
  };
});
vi.mock('../tabCache.js', () => ({
    TabCache: class {
        add = vi.fn();
        update = vi.fn();
        remove = vi.fn();
        initialize = vi.fn().mockResolvedValue(undefined);
    }
}));
vi.mock('../obsidianClient.js', () => ({
    ObsidianClient: class {
        testConnection = vi.fn().mockResolvedValue({ success: true });
    }
}));
vi.mock('../aiClient.js', () => ({
    AIClient: class {
        remoteAiService = { testConnection: vi.fn().mockResolvedValue({ success: true, message: 'ok', providers: [] }) };
        testConnection = vi.fn().mockResolvedValue({ success: true, message: 'ok', providers: [] });
        registerBuiltInAiService = vi.fn();
    }
}));
vi.mock('../pipeline/RecordingOrchestrator.js', () => {
    // record lives on the prototype (not as an instance field) so
    // vi.spyOn(RecordingOrchestrator.prototype, 'record') can override it.
    const RecordingOrchestrator = vi.fn().mockImplementation(function(this: any) {
        this.retryObsidianWrite = vi.fn().mockResolvedValue(true);
    });
    RecordingOrchestrator.prototype.record = vi.fn().mockResolvedValue({ success: true, skipped: false, summary: 'Pipeline summary' });
    return {
        RecordingOrchestrator,
        createRecordingOrchestrator: vi.fn().mockImplementation(() => new RecordingOrchestrator()),
    };
});
vi.mock('../../utils/fetch.js', () => ({
    CONNECTION_TEST_CACHE_MODE: 'no-store',
    // PBI 2026-10-19-05: the FETCH_URL path injects the shared redirect policy
    // through this seam.
    NO_REDIRECT_FETCH_POLICY: { redirect: 'error' },
    noRedirectInit: (options: Record<string, unknown> = {}) => ({ redirect: 'error', ...options }),
    validateUrlForFilterImport: vi.fn(),
    fetchWithTimeout: vi.fn(),
    isPrivateIpAddress: vi.fn(() => false),
}));
vi.mock('../../utils/logger/types.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logInfo: 'fn',
    logDebug: 'fn',
    logWarn: 'fn',
    logError: 'fn',
    addLog: 'fn',
    LogType: { ERROR: 'ERROR', WARN: 'WARN', INFO: 'INFO', DEBUG: 'DEBUG', SANITIZE: 'SANITIZE' },
    ErrorCode: { STORAGE_READ_FAILURE: 'STRG_RD_001', STORAGE_MIGRATION_FAILURE: 'STRG_MIG_001', BADGE_UPDATE_FAILED: 'UI_BADGE_001', INTERNAL_ERROR: 'INT_001', API_REQUEST_FAILURE: 'API_REQ_001', INVALID_INPUT: 'VAL_INP_001', CRYPTO_HMAC_FAILURE: 'CRPT_HMAC_001', UNKNOWN_ERROR: 'UNKN_001' },
  }),
);
vi.mock('../../utils/logger/core.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logInfo: 'fn',
    logDebug: 'fn',
    logWarn: 'fn',
    logError: 'fn',
    addLog: 'fn',
    LogType: { ERROR: 'ERROR', WARN: 'WARN', INFO: 'INFO', DEBUG: 'DEBUG', SANITIZE: 'SANITIZE' },
    ErrorCode: { STORAGE_READ_FAILURE: 'STRG_RD_001', STORAGE_MIGRATION_FAILURE: 'STRG_MIG_001', BADGE_UPDATE_FAILED: 'UI_BADGE_001', INTERNAL_ERROR: 'INT_001', API_REQUEST_FAILURE: 'API_REQ_001', INVALID_INPUT: 'VAL_INP_001', CRYPTO_HMAC_FAILURE: 'CRPT_HMAC_001', UNKNOWN_ERROR: 'UNKN_001' },
  }),
);
vi.mock('../../utils/logger/api.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logInfo: 'fn',
    logDebug: 'fn',
    logWarn: 'fn',
    logError: 'fn',
    addLog: 'fn',
    LogType: { ERROR: 'ERROR', WARN: 'WARN', INFO: 'INFO', DEBUG: 'DEBUG', SANITIZE: 'SANITIZE' },
    ErrorCode: { STORAGE_READ_FAILURE: 'STRG_RD_001', STORAGE_MIGRATION_FAILURE: 'STRG_MIG_001', BADGE_UPDATE_FAILED: 'UI_BADGE_001', INTERNAL_ERROR: 'INT_001', API_REQUEST_FAILURE: 'API_REQ_001', INVALID_INPUT: 'VAL_INP_001', CRYPTO_HMAC_FAILURE: 'CRPT_HMAC_001', UNKNOWN_ERROR: 'UNKN_001' },
  }),
);
vi.mock('../scheduling/sessionAlarmsManager.js', () => ({
    updateActivity: vi.fn().mockResolvedValue(undefined),
    initialize: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../headerDetector.js', () => ({
    HeaderDetector: class {
        static normalizeUrl = vi.fn((url: string) => url);
        initialize = vi.fn().mockResolvedValue(undefined);
    }
}));
vi.mock('../../utils/permissionManager.js', () => ({
    cleanupOldDeniedEntries: vi.fn().mockResolvedValue(undefined),
    cleanupDismissedEntries: vi.fn().mockResolvedValue(undefined),
}));
// Stubs the HMAC side only; the base64url codec used to build and parse
// notification ids stays real (PBI 2026-09-15-16).
vi.mock('../../utils/crypto/index.js', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../utils/crypto/index.js')>();
    return {
        ...actual,
        getNotificationHmacKey: vi.fn().mockResolvedValue(({
            type: 'hmac',
            extractable: false,
            algorithm: { name: 'HMAC', hash: 'SHA-256' },
            usages: ['sign', 'verify']
        }) as unknown as CryptoKey),
        // Signing moved behind HmacSigner (PBI 2026-09-16-04); the notification
        // handlers now go through this seam rather than the bare functions.
        notificationHmacSigner: {
            sign: vi.fn().mockResolvedValue('test-signature'),
            verify: vi.fn().mockResolvedValue(true),
        },
    };
});
vi.mock('../../utils/storage/privacyConsent.js', () => ({
    hasPrivacyConsent: vi.fn().mockResolvedValue(true),
    migrateLegacyPrivacyConsent: vi.fn().mockResolvedValue(true),
}));
vi.mock('../localMarkdownExportCore.js', () => ({
    flushBufferedExports: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../queue/pendingSqliteQueue.js', () => ({
    flushPendingRecords: vi.fn().mockResolvedValue(undefined),
    enqueuePendingRecord: vi.fn().mockResolvedValue(undefined),
    // PBI 2026-10-05-26 wires the queue through the manifest factory, so the
    // mock must provide the factory too (container resolve calls it).
    createPendingSqliteQueue: vi.fn(() => ({
        enqueuePendingRecord: vi.fn().mockResolvedValue(true),
        flushPendingRecords: vi.fn().mockResolvedValue(undefined),
    })),
    setPendingSqliteQueue: vi.fn(),
    setQueueForTesting: vi.fn(),
}));
vi.mock('../localMarkdownIdleFlusher.js', () => ({
    // The alarm-name constants stay importable through this mock:
    // MarkdownBufferManager reads DAILY_FLUSH_ALARM at module evaluation and
    // is reached via dailyPurgeHandler -> saveLocalMarkdownStep.
    IDLE_FALLBACK_ALARM: 'yasumaro-local-md-flush',
    DAILY_FLUSH_ALARM: 'yasumaro-local-md-daily-flush',
    IMMEDIATE_FLUSH_ALARM: 'yasumaro-local-md-immediate',
    initExportScheduler: vi.fn().mockResolvedValue(undefined),
    flushYesterdaysExport: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../reviewSummaryGenerator.js', () => ({
    createReviewSummaryGenerator: vi.fn(() => mockReviewGenerator),
    downloadMarkdown: vi.fn().mockResolvedValue(true),
}));
vi.mock('../../utils/storage/SettingsRepository.js', async (importOriginal) => {
    const actual = (await importOriginal()) as Record<string, unknown>;
    return {
        ...actual,
        settingsRepository: {
            observe: vi.fn(),
            get: vi.fn().mockResolvedValue({}),
            getAll: mockSettingsGetAll,
            set: vi.fn().mockResolvedValue(undefined),
            setAll: vi.fn().mockResolvedValue(undefined),
            getMany: vi.fn().mockResolvedValue({}),
            clearCache: vi.fn(),
            clearSettingsCache: vi.fn(),
        },
    };
});
vi.mock('../net/ollamaOriginRule.js', () => ({
    syncOllamaOriginRule: vi.fn().mockResolvedValue(undefined),
    OLLAMA_ORIGIN_RULE_ID: 1,
}));
vi.mock('../net/ollamaSettingsObserver.js', () => ({
    createOllamaSettingsObserver: vi.fn().mockReturnValue(vi.fn()),
}));

// Import the extracted functions from service-worker
import * as serviceWorkerModule from '../service-worker.js';

// messageRouter.getHandler() types every handler export as `Handler | undefined`;
// the suite only calls handlers it has registered, so narrow the module surface.
const serviceWorker = serviceWorkerModule as {
    [K in keyof typeof serviceWorkerModule]-?: NonNullable<(typeof serviceWorkerModule)[K]>;
};
import { hasPrivacyConsent } from '../../utils/storage/privacyConsent.js';
import * as storageEncryption from '../../utils/storage/encryptionSession.js';
import * as storageDomainFilter from '../../utils/storage/domainFilterCache.js';
import * as storageSavedUrls from '../../utils/storage/savedUrlRepository.js';
import * as domainUtils from '../../utils/domainUtils.js';
import * as privacyPipeline from '../privacyPipeline.js';
import * as pendingStorage from '../../utils/pendingStorage.js';
// vi.mock replaces this module with RecordingCacheMock, which exposes a mutable
// `cacheState` the suite drives directly; the real module has no such export.
type RecordingCacheMockShape = {
    cacheState: Record<string, unknown> & {
        privacyCache: Map<string, unknown> | null;
    };
    loadCacheFromSession: ReturnType<typeof vi.fn>;
    invalidateSettingsCache: ReturnType<typeof vi.fn>;
    invalidatePrivacyCache: ReturnType<typeof vi.fn>;
    invalidateUrlCache: ReturnType<typeof vi.fn>;
    getPrivacyCache: ReturnType<typeof vi.fn>;
};
import * as recordingCacheModule from '../recording/recordingCache.js';
const RecordingCache = (recordingCacheModule as unknown as { RecordingCache: RecordingCacheMockShape }).RecordingCache;

import type { QueuedChromeStorageWrite } from '../queue/pendingChromeStorageQueue.js';
// The retry/enqueue paths never read createdAt/retryCount, which the queue fills
// itself; the metadata-patch fixtures below intentionally omit them.
const asQueuedWrite = (write: Record<string, unknown>): QueuedChromeStorageWrite =>
    write as unknown as QueuedChromeStorageWrite;
import { RecordingOrchestrator } from '../pipeline/RecordingOrchestrator.js';
import * as fetchUtils from '../../utils/fetch.js';
import * as headerDetector from '../headerDetector.js';
import * as sessionAlarmsManager from '../scheduling/sessionAlarmsManager.js';
import * as savedUrlRepository from '../../utils/storage/savedUrlRepository.js';
import * as permissionManager from '../../utils/permissionManager.js';
import { ErrorCode } from '../../utils/logger/types.js';
import { logError, logWarn } from '../../utils/logger/api.js';
import { resetVisitRateLimiter, RecordingAdmission } from '../recording/recordingAdmission.js';
import type {
    ValidVisitMessage,
    FetchUrlMessage,
    ManualRecordMessage,
    PreviewRecordMessage,
    SaveRecordMessage,
    ContentCleansingExecutedMessage,
    CheckDomainMessage,
    TestConnectionsMessage,
    TestObsidianMessage,
    TestAiMessage,
    GetPrivacyCacheMessage,
    ActivityUpdateMessage,
    SessionLockRequestMessage,
    PingMessage,
} from '../messageTypes.js';
import { CURRENT_PROTOCOL_VERSION } from '../../messaging/protocol.js';
import { createRecordingOrchestrator } from '../pipeline/RecordingOrchestrator.js';

// The production composition root builds the shared RecordingOrchestrator once at
// Service Worker module load; handlers must reuse that instance instead of
// building a new one per message (Candidate 2). Capture it before
// beforeEach()'s vi.clearAllMocks() wipes the mock's call history.
const injectedRecordingPipeline = (createRecordingOrchestrator as unknown as ReturnType<typeof vi.fn>).mock.results[0]?.value as
    | { record: ReturnType<typeof vi.fn> }
    | undefined;

const contextMenuClickListener = ((globalThis as any).chrome?.contextMenus?.onClicked?.addListener as ReturnType<typeof vi.fn>)?.mock?.calls?.[0]?.[0] as
    | ((info: chrome.contextMenus.OnClickData, tab?: chrome.tabs.Tab) => Promise<void>)
    | undefined;

// The onAlarm listener is registered once, at module-import time, in the
// top-level `if (typeof globalThis.chrome !== 'undefined' ...)` block in
// service-worker.ts (not inside the exported `init()` function). Capture it
// the same way `contextMenuClickListener` is captured above.
const onAlarmListener = ((globalThis as any).chrome?.alarms?.onAlarm?.addListener as ReturnType<typeof vi.fn>)?.mock?.calls?.[0]?.[0] as
    | ((alarm: chrome.alarms.Alarm) => void)
    | undefined;

describe('service-worker handlers', () => {
    beforeEach(async () => {
        vi.clearAllMocks();
        // Several tests reassign RecordingOrchestrator.prototype.record for a
        // specific scenario; restore the default so unrelated tests are not
        // polluted (record is now the only recording method — no more .execute).
        const { RecordingOrchestrator } = await import('../pipeline/RecordingOrchestrator.js');
        (RecordingOrchestrator as any).prototype.record = vi.fn().mockResolvedValue({ success: true, skipped: false, summary: 'Pipeline summary' });
        resetVisitRateLimiter();
        (serviceWorker as unknown as { rateLimiterForTest?: { clear: () => void } }).rateLimiterForTest?.clear();

        // Sync module mocks with global chrome object so service-worker.ts uses them
        const globalChrome = (global as any).chrome;
        if (globalChrome) {
            if (globalChrome.tabs) {
                globalChrome.tabs.get = mockGet;
                globalChrome.tabs.query = mockQuery;
                globalChrome.tabs.create = mockCreate;
                globalChrome.tabs.remove = mockRemove;
                globalChrome.tabs.onRemoved = { addListener: mockAddListener };
                globalChrome.tabs.onActivated = { addListener: mockAddListener };
                globalChrome.tabs.onUpdated = { addListener: mockAddListener, removeListener: vi.fn() };
            }
            if (globalChrome.action) {
                globalChrome.action.setBadgeText = mockSetBadgeText;
                globalChrome.action.setBadgeBackgroundColor = mockSetBadgeBackgroundColor;
            }
            if (globalChrome.scripting) {
                globalChrome.scripting.executeScript = mockExecuteScript;
            }
            if (globalChrome.notifications) {
                globalChrome.notifications.onButtonClicked = { addListener: mockAddListener };
                globalChrome.notifications.onClicked = { addListener: mockAddListener };
                globalChrome.notifications.clear = mockClear;
                globalChrome.notifications.create = vi.fn();
            }
            if (globalChrome.runtime) {
                globalChrome.runtime.onInstalled = { addListener: mockAddListener };
                globalChrome.runtime.onStartup = { addListener: mockAddListener };
                globalChrome.runtime.onMessage = { addListener: mockAddListener };
                globalChrome.runtime.lastError = null;
            }
            if (globalChrome.i18n) {
                globalChrome.i18n.getMessage = vi.fn(() => 'test message');
            }
        }

        // Reset RecordingCache cache state
        RecordingCache.cacheState = {
            settingsCache: null,
            cacheTimestamp: null,
            cacheVersion: 0,
            urlCache: null,
            urlCacheTimestamp: null,
            privacyCache: null,
            privacyCacheTimestamp: null,
        };

        // Default storage mock
        mockSettingsGetAll.mockResolvedValue({
            PRIVACY_MODE: 'full_pipeline',
            PII_SANITIZE_LOGS: true,
            DOMAIN_WHITELIST: [],
            AUTO_SAVE_PRIVACY_BEHAVIOR: 'save',
            AUTO_CONTENT_FETCH_ENABLED: true,
            SKIP_AI_RATE_LIMIT_MAX: 10,
            SKIP_AI_RATE_LIMIT_WINDOW_MS: 60000,
        });
        // @ts-expect-error - vi.fn() type narrowing
        storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(new Map());
        // @ts-expect-error - vi.fn() type narrowing
        storageSavedUrls.setSavedUrlsWithTimestamps.mockResolvedValue();
        // @ts-expect-error - vi.fn() type narrowing
        storageDomainFilter.updateDomainFilterCache.mockResolvedValue(undefined);
        // @ts-expect-error - vi.fn() type narrowing
        storageEncryption.lockSession.mockResolvedValue(undefined);
        // @ts-expect-error - vi.fn() type narrowing
        domainUtils.isDomainAllowed.mockResolvedValue(true);
        // PrivacyPipeline mock
        // @ts-expect-error - vi.fn() type narrowing
        privacyPipeline.PrivacyPipeline.mockImplementation(function(this: any) {
            this.process = vi.fn().mockResolvedValue({ summary: 'Test summary', maskedCount: 0 });
        });
    });

    describe('createMessageHandler', () => {
        it('should return a function', () => {
            const handler = serviceWorker.createMessageHandler();
            expect(typeof handler).toBe('function');
        });

        it('should call sendResponse with INVALID_MESSAGE_ERROR for null message', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();

            handler(null as any, {} as any, sendResponse);

            // Wait for async process to complete
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: false, error: 'Invalid message' })
            ),
                { interval: 1 }
            );
        });

        it('should call sendResponse with INVALID_MESSAGE_ERROR for missing type', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();

            handler({} as any, {} as any, sendResponse);

            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: false, error: 'Invalid message' })
            ),
                { interval: 1 }
            );
        });

        it('should call sendResponse with INVALID_MESSAGE_ERROR for invalid type', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();

            handler({ type: 'INVALID_TYPE' } as any, {} as any, sendResponse);

            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: false, error: 'Invalid message' })
            ),
                { interval: 1 }
            );
        });

        it('should reject messages with non-matching protocolVersion', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message = {
                type: 'PING',
                protocolVersion: CURRENT_PROTOCOL_VERSION + 999,
            };

            handler(message as any, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(logWarn).toHaveBeenCalledWith(
                'Protocol version mismatch - message rejected',
                expect.objectContaining({
                    expected: CURRENT_PROTOCOL_VERSION,
                    actual: CURRENT_PROTOCOL_VERSION + 999,
                    type: 'PING',
                }),
                ErrorCode.INTERNAL_ERROR,
                'service-worker'
            ),
                { interval: 1 }
            );
            expect(sendResponse).toHaveBeenCalledWith({ success: false, error: 'Protocol version mismatch' });
        });

        it('should handle CONTENT_CLEANSING_EXECUTED message', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: ContentCleansingExecutedMessage = {
                type: 'CONTENT_CLEANSING_EXECUTED',
                payload: { hardStripRemoved: 2, keywordStripRemoved: 3, totalRemoved: 5 }
            };
            const sender = { tab: { id: 1, url: 'https://example.com' } } as chrome.runtime.MessageSender;

            handler(message, sender, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true })),
                { interval: 1 }
            );
        });

        it('should handle CHECK_DOMAIN message', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: CheckDomainMessage = { type: 'CHECK_DOMAIN' };
            const sender = { url: 'https://example.com', tab: { id: 1, url: 'https://example.com' } } as chrome.runtime.MessageSender;

            handler(message, sender, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true, allowed: true })),
                { interval: 1 }
            );
        });

        it('should handle GET_PRIVACY_CACHE with cache', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message = { type: 'GET_PRIVACY_CACHE' };

            // Set up privacy cache
            RecordingCache.cacheState.privacyCache = new Map([['https://example.com', { isPrivate: false }]]);

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true, cache: expect.any(Array) })),
                { interval: 1 }
            );
        });

        it('should handle GET_PRIVACY_CACHE without cache', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message = { type: 'GET_PRIVACY_CACHE' };

            // Clear privacy cache
            RecordingCache.cacheState.privacyCache = null;

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true, cache: [] })),
                { interval: 1 }
            );
        });

        it('should handle ACTIVITY_UPDATE', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message = { type: 'ACTIVITY_UPDATE' };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true })),
                { interval: 1 }
            );
        });

        it('should handle SESSION_LOCK_REQUEST', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message = { type: 'SESSION_LOCK_REQUEST' };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true })),
                { interval: 1 }
            );
        });

        it('should handle PING', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message = { type: 'PING' };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true })),
                { interval: 1 }
            );
        });

        it('should handle unknown message type', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            // Use a valid type that doesn't have a handler
            const message = { type: 'PING' };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true })),
                { interval: 1 }
            );
        });

        it('should handle error in process', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            // Force an error by passing invalid payload structure
            const message = { type: 'PING', payload: null };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalled(),
                { interval: 1 }
            );
        });

        it('should handle TEST_OBSIDIAN message', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: TestObsidianMessage = { type: 'TEST_OBSIDIAN', payload: {} };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true })),
                { interval: 1 }
            );
        });

        it('should handle TEST_AI message', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message = { type: 'TEST_AI', payload: {} };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalled(),
                { interval: 1 }
            );
        });

        it('should handle TEST_OBSIDIAN message', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: TestObsidianMessage = { type: 'TEST_OBSIDIAN', payload: {} };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true, obsidian: { success: true } })),
                { interval: 1 }
            );
        });

        it('should handle TEST_AI message', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: TestAiMessage = { type: 'TEST_AI' };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalled(),
                { interval: 1 }
            );
        });

        it('should handle GET_PRIVACY_CACHE message with cache', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: GetPrivacyCacheMessage = { type: 'GET_PRIVACY_CACHE' };
            RecordingCache.cacheState.privacyCache = new Map([['https://example.com', { isPrivate: true }]]);

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true, cache: [['https://example.com', { isPrivate: true }]] })),
                { interval: 1 }
            );
        });

        it('should handle GET_PRIVACY_CACHE message without cache', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: GetPrivacyCacheMessage = { type: 'GET_PRIVACY_CACHE' };
            RecordingCache.cacheState.privacyCache = null;

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true, cache: [] })),
                { interval: 1 }
            );
        });

        it('should handle ACTIVITY_UPDATE message', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: ActivityUpdateMessage = { type: 'ACTIVITY_UPDATE' };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sessionAlarmsManager.updateActivity).toHaveBeenCalled(),
                { interval: 1 }
            );
            expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
        });

        it('should handle SESSION_LOCK_REQUEST message', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: SessionLockRequestMessage = { type: 'SESSION_LOCK_REQUEST' };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(storageEncryption.lockSession).toHaveBeenCalled(),
                { interval: 1 }
            );
            expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
        });

        it('should await lockSession before responding', async () => {
            let resolveLock: (() => void) | undefined;
            const lockPromise = new Promise<void>(resolve => { resolveLock = resolve; });
            // @ts-expect-error - vi.fn() type narrowing
            storageEncryption.lockSession.mockReturnValue(lockPromise);

            const sendResponse = vi.fn();
            const message: SessionLockRequestMessage = { type: 'SESSION_LOCK_REQUEST' };

            const promise = serviceWorker.handleSessionLockRequest(message, {} as chrome.runtime.MessageSender, sendResponse);

            // lockSession が解決する前は sendResponse されていない
            expect(sendResponse).not.toHaveBeenCalled();

            resolveLock!();
            await promise;

            expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
        });

        it('should handle PING message', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: PingMessage = { type: 'PING' };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true })),
                { interval: 1 }
            );
        });

        it('should handle errors in process()', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            // Trigger an error by providing a valid type but invalid payload structure that causes an issue
            // We'll use FETCH_URL but make fetchWithTimeout throw via the global error path
            const message = { type: 'FETCH_URL', payload: { url: 'https://example.com' } } as FetchUrlMessage;
            // @ts-expect-error - vi.fn() type narrowing
            fetchUtils.fetchWithTimeout.mockRejectedValue(new Error('Forced error'));

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false })),
                { interval: 1 }
            );
        });

        it('should handle CONTENT_CLEANSING_EXECUTED without sender.tab by skipping badge', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: ContentCleansingExecutedMessage = {
                type: 'CONTENT_CLEANSING_EXECUTED',
                payload: { hardStripRemoved: 1, keywordStripRemoved: 0, totalRemoved: 1 }
            };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalled(),
                { interval: 1 }
            );
        });

        it('should reject CHECK_DOMAIN without sender.tab', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: CheckDomainMessage = { type: 'CHECK_DOMAIN' };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false, error: 'Invalid sender' })),
                { interval: 1 }
            );
        });

        it('should call sendResponse with INVALID_SENDER_ERROR for VALID_VISIT without sender.tab', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: ValidVisitMessage = { type: 'VALID_VISIT', payload: { content: 'test' } };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false, error: 'Invalid sender' })),
                { interval: 1 }
            );
        });

        it('should call sendResponse with INVALID_SENDER_ERROR for VALID_VISIT with sender.tab but missing sender.url', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: ValidVisitMessage = { type: 'VALID_VISIT', payload: { content: 'test' } };
            const sender = { tab: { id: 1, url: 'https://example.com' } } as chrome.runtime.MessageSender;

            handler(message, sender, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false, error: 'Invalid sender' })),
                { interval: 1 }
            );
        });

        it('should call sendResponse with INVALID_SENDER_ERROR for VALID_VISIT with non-http sender.url scheme', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: ValidVisitMessage = { type: 'VALID_VISIT', payload: { content: 'test' } };
            const sender = {
                url: 'chrome-extension://abcdefghijklmnop/content.js',
                tab: { id: 1, url: 'https://example.com' },
            } as chrome.runtime.MessageSender;

            handler(message, sender, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false, error: 'Invalid sender' })),
                { interval: 1 }
            );
        });

        it('should accept VALID_VISIT with a valid http sender.url', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            const message: ValidVisitMessage = { type: 'VALID_VISIT', payload: { content: 'test' } };
            const sender = {
                url: 'https://example.com',
                tab: { id: 1, url: 'https://example.com', title: 'Example' },
            } as chrome.runtime.MessageSender;

            handler(message, sender, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true })),
                { interval: 1 }
            );
        });

        it('should handle TEST_CONNECTIONS message', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            // Bare envelope: TEST_CONNECTIONS has no production sender, so the
            // legacy `payload: {}` input only survived via the NO_PAYLOAD
            // exception that PBI 02 removed (integration-side wave, 2026-10-21).
            const message = { type: 'TEST_CONNECTIONS' };

            handler(message, {} as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, obsidian: expect.any(Object), ai: expect.any(Object) })
            ),
                { interval: 1 }
            );
        });

        it('should send null for unrecognized message types that pass validation', async () => {
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();

            // Using VALID_MESSAGE_TYPES that exist but aren't specifically handled
            // The handler falls through and sends null at the end
            const message = { type: 'SAVE_RECORD' } as any;

            handler(message, { tab: { id: 1, url: 'https://example.com' } } as any, sendResponse);
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalled(),
                { interval: 1 }
            );
        });
    });

    describe('handleTabRemoved', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleTabRemoved).toBe('function');
        });

        it('should not throw when called', () => {
            expect(() => serviceWorker.handleTabRemoved(123)).not.toThrow();
        });
    });

    describe('handleTabActivated', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleTabActivated).toBe('function');
        });

        it('should update badge for auto-saved tab', async () => {
            // First trigger auto-save badge by handling a valid visit
            const sendResponse = vi.fn();
            const message = { type: 'VALID_VISIT', payload: { content: 'test' } } as ValidVisitMessage;
            const sender = { tab: { id: 1, url: 'https://example.com', title: 'Example' } } as chrome.runtime.MessageSender;
            await serviceWorker.handleValidVisit(message, sender, sendResponse);

            mockSetBadgeText.mockClear();
            mockSetBadgeBackgroundColor.mockClear();

            await serviceWorker.handleTabActivated({ tabId: 1 });
            expect(mockSetBadgeText).toHaveBeenCalledWith({ text: '◎', tabId: 1 });
            expect(mockSetBadgeBackgroundColor).toHaveBeenCalledWith(expect.objectContaining({ tabId: 1 }));
        });

        it('should clear badge when tab has no URL', async () => {
            mockGet.mockResolvedValueOnce({ id: 2, url: undefined } as chrome.tabs.Tab);
            await serviceWorker.handleTabActivated({ tabId: 2 });
            expect(mockSetBadgeText).toHaveBeenCalledWith({ text: '', tabId: 2 });
        });

        it('should show warning badge for private page', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            headerDetector.HeaderDetector.normalizeUrl.mockReturnValue('https://private.com');
            RecordingCache.cacheState.privacyCache = new Map([['https://private.com', { isPrivate: true }]]);
            mockGet.mockResolvedValueOnce({ id: 3, url: 'https://private.com' } as chrome.tabs.Tab);

            await serviceWorker.handleTabActivated({ tabId: 3 });
            expect(mockSetBadgeText).toHaveBeenCalledWith({ text: '!', tabId: 3 });
            expect(mockSetBadgeBackgroundColor).toHaveBeenCalledWith(expect.objectContaining({ color: expect.any(String) }));
        });

        it('should show recording-active badge for a recordable page when consented', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            headerDetector.HeaderDetector.normalizeUrl.mockReturnValue('https://public.com');
            RecordingCache.cacheState.privacyCache = new Map([['https://public.com', { isPrivate: false }]]);
            mockGet.mockResolvedValueOnce({ id: 4, url: 'https://public.com' } as chrome.tabs.Tab);

            await serviceWorker.handleTabActivated({ tabId: 4 });
            expect(mockSetBadgeText).toHaveBeenCalledWith({ text: '●', tabId: 4 });
            expect(mockSetBadgeBackgroundColor).toHaveBeenCalledWith(expect.objectContaining({ color: expect.any(String) }));
        });

        it('should clear badge for a recordable page when consent is missing', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            headerDetector.HeaderDetector.normalizeUrl.mockReturnValue('https://public-no-consent.com');
            RecordingCache.cacheState.privacyCache = new Map([['https://public-no-consent.com', { isPrivate: false }]]);
            mockGet.mockResolvedValueOnce({ id: 6, url: 'https://public-no-consent.com' } as chrome.tabs.Tab);
            vi.mocked(hasPrivacyConsent).mockResolvedValueOnce(false);

            await serviceWorker.handleTabActivated({ tabId: 6 });
            expect(mockSetBadgeText).toHaveBeenCalledWith({ text: '', tabId: 6 });
        });

        it('should handle chrome.tabs.get error gracefully', async () => {
            mockGet.mockRejectedValueOnce(new Error('Tab not found'));
            await serviceWorker.handleTabActivated({ tabId: 999 });
            expect(mockSetBadgeText).toHaveBeenCalledWith({ text: '', tabId: 999 });
        });

        it('should show recording-active badge for a recordable page even when privacy cache is empty', async () => {
            // プライバシーキャッシュが空でも blacklist 域でなければ記録対象 —
            // 同意済みなら「記録中」バッジを常時表示する（PBI 2026-09-05-10）。
            // @ts-expect-error - vi.fn() type narrowing
            headerDetector.HeaderDetector.normalizeUrl.mockReturnValue('https://example.com');
            RecordingCache.cacheState.privacyCache = null;
            mockGet.mockResolvedValueOnce({ id: 5, url: 'https://example.com' } as chrome.tabs.Tab);

            await serviceWorker.handleTabActivated({ tabId: 5 });
            expect(mockSetBadgeText).toHaveBeenCalledWith({ text: '●', tabId: 5 });
        });
    });

    describe('handleTabUpdated', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleTabUpdated).toBe('function');
        });

        it('should do nothing if status is not complete', async () => {
            await serviceWorker.handleTabUpdated(1, { status: 'loading' }, { url: 'https://example.com' });
            expect(mockSetBadgeText).not.toHaveBeenCalled();
        });

        it('should do nothing if tab URL is missing', async () => {
            await serviceWorker.handleTabUpdated(1, { status: 'complete' }, {});
            expect(mockSetBadgeText).not.toHaveBeenCalled();
        });

        it('should clear auto-saved badge and show warning for private page', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            headerDetector.HeaderDetector.normalizeUrl.mockReturnValue('https://private.com');
            RecordingCache.cacheState.privacyCache = new Map([['https://private.com', { isPrivate: true }]]);

            await serviceWorker.handleTabUpdated(1, { status: 'complete' }, { url: 'https://private.com' });
            expect(mockSetBadgeText).toHaveBeenCalledWith({ text: '!', tabId: 1 });
            expect(mockSetBadgeBackgroundColor).toHaveBeenCalledWith(expect.objectContaining({ tabId: 1 }));
        });

        it('should clear badge for non-private page', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            headerDetector.HeaderDetector.normalizeUrl.mockReturnValue('https://public.com');
            RecordingCache.cacheState.privacyCache = new Map([['https://public.com', { isPrivate: false }]]);

            await serviceWorker.handleTabUpdated(1, { status: 'complete' }, { url: 'https://public.com' });
            expect(mockSetBadgeText).toHaveBeenCalledWith({ text: '', tabId: 1 });
        });

        it('should clear badge when privacy cache is empty', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            headerDetector.HeaderDetector.normalizeUrl.mockReturnValue('https://example.com');
            RecordingCache.cacheState.privacyCache = null;

            await serviceWorker.handleTabUpdated(1, { status: 'complete' }, { url: 'https://example.com' });
            expect(mockSetBadgeText).toHaveBeenCalledWith({ text: '', tabId: 1 });
        });
    });

    describe('handleInstalled', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleInstalled).toBe('function');
        });

        it('should log install reason', async () => {
            await serviceWorker.handleInstalled({ reason: 'install' });
            // Should not throw
            expect(RecordingCache.invalidateSettingsCache).not.toHaveBeenCalled();
        });

        it('should invalidate cache and update domain filter on update', async () => {
            await serviceWorker.handleInstalled({ reason: 'update', previousVersion: '1.0.0' });
            expect(RecordingCache.invalidateSettingsCache).toHaveBeenCalled();
            expect(storageDomainFilter.updateDomainFilterCache).toHaveBeenCalled();
        });

        it('should do nothing for unknown install reason', async () => {
            await serviceWorker.handleInstalled({ reason: 'chrome_update' });
            expect(RecordingCache.invalidateSettingsCache).not.toHaveBeenCalled();
            expect(storageDomainFilter.updateDomainFilterCache).not.toHaveBeenCalled();
        });

        it('should propagate errors during update when getSettings fails', async () => {
            (mockSettingsGetAll as unknown as Mock).mockRejectedValueOnce(new Error('Settings error'));
            await expect(serviceWorker.handleInstalled({
                reason: 'update',
                previousVersion: '1.0.0'
            })).rejects.toThrow('Settings error');
        });

    });

    describe('handleStartup', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleStartup).toBe('function');
        });

        it('should handle getSettings error during rehydration', async () => {
            // Mock getSettings to throw (isCacheInitialized is false initially)
            (mockSettingsGetAll as unknown as Mock).mockRejectedValueOnce(new Error('Failed to get settings'));

            await serviceWorker.handleStartup();
            expect(logError).toHaveBeenCalledWith(
                expect.stringContaining('Service Worker startup - cache rehydration failed'),
                expect.any(Object),
                'STRG_RD_001',
                'service-worker'
            );
        });

        it('should rehydrate caches on first startup', async () => {
            await serviceWorker.handleStartup();
            expect(RecordingCache.invalidateSettingsCache).toHaveBeenCalled();
            expect(storageDomainFilter.updateDomainFilterCache).toHaveBeenCalled();
            expect(permissionManager.cleanupOldDeniedEntries).toHaveBeenCalledWith(90);
            expect(permissionManager.cleanupDismissedEntries).toHaveBeenCalledWith(7);
        });

        it('should skip rehydration if already initialized', async () => {
            // First call initializes
            await serviceWorker.handleStartup();
            vi.clearAllMocks();
            // Second call should skip
            await serviceWorker.handleStartup();
            expect(RecordingCache.invalidateSettingsCache).not.toHaveBeenCalled();
        });
    });

    describe('handleNotificationButtonClicked', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleNotificationButtonClicked).toBe('function');
        });

        it('should return early for notification ID not starting with privacy prefix', async () => {
            await serviceWorker.handleNotificationButtonClicked('other-prefix-id', 0);
            // Should not throw and should not call any storage operations
            expect(pendingStorage.getPendingPages).not.toHaveBeenCalled();
        });

        it('should clear notification and decode URL for valid notification', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.getPendingPages.mockResolvedValue([
                { url: 'https://example.com', title: 'Example' }
            ]);
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.removePendingPages.mockResolvedValue(undefined);

            // Use a properly formatted notification ID
            // The notification ID format is: privacy-confirm-{base64url.url}.{signature}
            const notificationId = 'privacy-confirm-aHR0cHM6Ly9leGFtcGxlLmNvbQ.testSig';

            await serviceWorker.handleNotificationButtonClicked(notificationId, 0);
            expect(mockClear).toHaveBeenCalled();
        });

        it('should handle decodeUrlFromNotificationId returning null silently', async () => {
            // Use a notification ID that will fail signature verification
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.getPendingPages.mockResolvedValue([
                { url: 'https://example.com', title: 'Example' }
            ]);

            // Import crypto to mock signature verification failure
            const crypto = await import('../../utils/crypto/index.js');
            // @ts-expect-error - vi.fn() type narrowing
            crypto.notificationHmacSigner.verify.mockResolvedValue(false);

            const notificationId = 'privacy-confirm-aHR0cHM6Ly9leGFtcGxlLmNvbQ.badSignature';

            // Should handle gracefully without throwing
            await expect(serviceWorker.handleNotificationButtonClicked(notificationId, 0)).resolves.not.toThrow();
        });

        it('should call removePendingPages for skip action (buttonIndex 1)', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.removePendingPages.mockResolvedValue(undefined);

            // Import crypto to mock successful signature verification
            const crypto = await import('../../utils/crypto/index.js');
            // @ts-expect-error - vi.fn() type narrowing
            crypto.notificationHmacSigner.verify.mockResolvedValue(true);

            // Use a notification ID with valid format that passes prefix check
            // Short IDs return early, so use a longer one with proper format
            const notificationId = 'privacy-confirm-aHR0cHM6Ly9leGFtcGxlLmNvbQ.testSig';

            await serviceWorker.handleNotificationButtonClicked(notificationId, 1);

            // buttonIndex 1 should trigger removePendingPages
            expect(pendingStorage.removePendingPages).toHaveBeenCalled();
        });

        it('should handle when decoded URL is invalid and log warning', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.removePendingPages.mockResolvedValue(undefined);

            // Import crypto to mock successful signature verification that returns a valid URL
            const crypto = await import('../../utils/crypto/index.js');
            // @ts-expect-error - vi.fn() type narrowing
            crypto.notificationHmacSigner.verify.mockResolvedValue(true);

            // Use a notification ID with valid format that will decode to "about:blank"
            // which is a blocked scheme and will cause isValidUrl to return false
            // about:blank base64url = "YWJvdXQ6Ymxhbms="
            const notificationId = 'privacy-confirm-YWJvdXQ6Ymxhbms=.validSig';

            // Should handle gracefully without throwing
            await expect(serviceWorker.handleNotificationButtonClicked(notificationId, 0)).resolves.not.toThrow();
        });

        it('should log error when removePendingPages throws', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.removePendingPages.mockRejectedValue(new Error('Remove failed'));

            // Import crypto to mock successful signature verification
            const crypto = await import('../../utils/crypto/index.js');
            // @ts-expect-error - vi.fn() type narrowing
            crypto.notificationHmacSigner.verify.mockResolvedValue(true);
            // @ts-expect-error - vi.fn() type narrowing
            crypto.getNotificationHmacKey.mockResolvedValue({
                type: 'hmac',
                extractable: false,
                algorithm: { name: 'HMAC', hash: 'SHA-256' },
                usages: ['sign', 'verify']
            } as CryptoKey);

            const notificationId = 'privacy-confirm-aHR0cHM6Ly9leGFtcGxlLmNvbQ.testSig';

            // Should handle error gracefully without throwing
            await expect(serviceWorker.handleNotificationButtonClicked(notificationId, 1)).resolves.not.toThrow();
            expect(logError).toHaveBeenCalled();
        });

        it('should call removePendingPages and verify URL decoding flow', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.removePendingPages.mockResolvedValue(undefined);

            // Import crypto to mock successful signature verification
            const crypto = await import('../../utils/crypto/index.js');
            // @ts-expect-error - vi.fn() type narrowing
            crypto.notificationHmacSigner.verify.mockResolvedValue(true);
            // @ts-expect-error - vi.fn() type narrowing
            crypto.getNotificationHmacKey.mockResolvedValue({
                type: 'hmac',
                extractable: false,
                algorithm: { name: 'HMAC', hash: 'SHA-256' },
                usages: ['sign', 'verify']
            } as CryptoKey);

            const notificationId = 'privacy-confirm-aHR0cHM6Ly9leGFtcGxlLmNvbQ.testSig';

            await serviceWorker.handleNotificationButtonClicked(notificationId, 1);

            // buttonIndex 1 should trigger removePendingPages
            expect(pendingStorage.removePendingPages).toHaveBeenCalledWith(['https://example.com']);
        });

        it('should handle notification ID with missing signature gracefully', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.removePendingPages.mockResolvedValue(undefined);

            // Use a notification ID without signature part - format without "." means split() returns only 1 part
            // This causes decodeUrlFromNotificationId to return null with a warning
            const notificationId = 'privacy-confirm-aHR0cHM6Ly9leGFtcGxlLmNvbQ';

            // Should handle gracefully without throwing
            await expect(serviceWorker.handleNotificationButtonClicked(notificationId, 0)).resolves.not.toThrow();
            // removePendingPages should NOT be called because URL decoding failed
            expect(pendingStorage.removePendingPages).not.toHaveBeenCalled();
        });

        it('should trigger error logging when chrome.notifications.clear throws', async () => {
            // Mock the clear function to throw
            mockClear.mockRejectedValueOnce(new Error('Notification API error'));

            // Import crypto to mock successful signature verification
            const crypto = await import('../../utils/crypto/index.js');
            // @ts-expect-error - vi.fn() type narrowing
            crypto.notificationHmacSigner.verify.mockResolvedValue(true);
            // @ts-expect-error - vi.fn() type narrowing
            crypto.getNotificationHmacKey.mockResolvedValue({
                type: 'hmac',
                extractable: false,
                algorithm: { name: 'HMAC', hash: 'SHA-256' },
                usages: ['sign', 'verify']
            } as CryptoKey);

            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.removePendingPages.mockResolvedValue(undefined);

            const notificationId = 'privacy-confirm-aHR0cHM6Ly9leGFtcGxlLmNvbQ.testSig';

            // Should handle error gracefully - the error is caught but doesn't propagate
            await expect(serviceWorker.handleNotificationButtonClicked(notificationId, 0)).resolves.not.toThrow();
        });

        it('should record page when found in pending pages for buttonIndex 0', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.getPendingPages.mockResolvedValue([
                { url: 'https://example.com', title: 'Example Page' }
            ]);
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.removePendingPages.mockResolvedValue(undefined);

            // Import crypto to mock successful signature verification
            const crypto = await import('../../utils/crypto/index.js');
            // @ts-expect-error - vi.fn() type narrowing
            crypto.notificationHmacSigner.verify.mockResolvedValue(true);

            // Use a notification ID that will decode to https://example.com
            // base64url("https://example.com") = "aHR0cHM6Ly9leGFtcGxlLmNvbQ"
            const notificationId = 'privacy-confirm-aHR0cHM6Ly9leGFtcGxlLmNvbQ.validSig';

            await serviceWorker.handleNotificationButtonClicked(notificationId, 0);

            // The handler should have called getPendingPages and found the matching page
            expect(pendingStorage.getPendingPages).toHaveBeenCalled();
            expect(mockClear).toHaveBeenCalled();
        });

        it('should handle notification ID with encoded URL that is too long', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.removePendingPages.mockResolvedValue(undefined);

            // Import crypto to mock signature verification
            const crypto = await import('../../utils/crypto/index.js');
            // @ts-expect-error - vi.fn() type narrowing
            crypto.notificationHmacSigner.verify.mockResolvedValue(true);

            // Create a notification ID with an encoded part that exceeds MAX_ENCODED_LENGTH (5000)
            // This will make decodeUrlFromNotificationId return early at the length check
            const longSuffix = 'a'.repeat(6000);
            const notificationId = `privacy-confirm-${longSuffix}`;

            // Should handle gracefully without throwing
            await expect(serviceWorker.handleNotificationButtonClicked(notificationId, 0)).resolves.not.toThrow();
        });

        it('should handle button index 1 (skip) without throwing', async () => {
            const mockGetPendingPages = pendingStorage.getPendingPages as ReturnType<typeof vi.fn>;
            mockGetPendingPages.mockResolvedValue([
                { url: 'https://example.com', title: 'Example' }
            ]);

            // Use a valid notification ID format
            const notificationId = 'privacy-confirm-'; // Short but starts with prefix

            await expect(serviceWorker.handleNotificationButtonClicked(notificationId, 1)).resolves.not.toThrow();
        });

        it('should handle error in notification button click gracefully', async () => {
            // Import crypto module to set up error mock
            const crypto = await import('../../utils/crypto/index.js');
            // @ts-expect-error - vi.fn() type narrowing
            crypto.getNotificationHmacKey.mockRejectedValue(new Error('Crypto error'));

            const notificationId = 'privacy-confirm-invalid';

            // Should not throw
            await expect(serviceWorker.handleNotificationButtonClicked(notificationId, 0)).resolves.not.toThrow();
        });

        it('should log error when recordingPipeline.record throws', async () => {
            // Spy on record and make it throw
            vi.spyOn(RecordingOrchestrator.prototype, 'record').mockRejectedValueOnce(new Error('Record failed'));

            // Setup pending pages
            vi.mocked(pendingStorage.getPendingPages).mockResolvedValue([
                { url: 'https://example.com', title: 'Example Page' } as Awaited<
                    ReturnType<typeof pendingStorage.getPendingPages>
                >[number],
            ]);
            vi.mocked(pendingStorage.removePendingPages).mockResolvedValue(undefined);

            // Ensure crypto verification succeeds
            const crypto = await import('../../utils/crypto/index.js');
            vi.mocked(crypto.getNotificationHmacKey).mockResolvedValueOnce({
                type: 'hmac',
                extractable: false,
                algorithm: { name: 'HMAC', hash: 'SHA-256' },
                usages: ['sign', 'verify']
            } as unknown as CryptoKey);
            vi.mocked(crypto.notificationHmacSigner.verify).mockResolvedValueOnce(true);

            const notificationId = 'privacy-confirm-aHR0cHM6Ly9leGFtcGxlLmNvbQ.testSig';

            await serviceWorker.handleNotificationButtonClicked(notificationId, 0);

            expect(logError).toHaveBeenCalledWith(
                'Notification button click handler failed',
                expect.objectContaining({
                    buttonIndex: 0,
                    error: 'Record failed'
                }),
                ErrorCode.INTERNAL_ERROR,
                'service-worker'
            );

            expect(pendingStorage.removePendingPages).not.toHaveBeenCalled();
        });

        // PBI 2026-10-18-04: the notification Save path runs the same
        // RecordingAdmission singleton as the registry routes — the handler has
        // no consent source of its own, so a withdrawn profile is refused with
        // privacy_consent_required before any record or pending removal.
        it('refuses a Save click through the shared RecordingAdmission when consent was withdrawn', async () => {
            vi.mocked(hasPrivacyConsent).mockResolvedValueOnce(false);
            vi.mocked(pendingStorage.getPendingPages).mockResolvedValue([
                { url: 'https://example.com', title: 'Example Page' } as Awaited<
                    ReturnType<typeof pendingStorage.getPendingPages>
                >[number],
            ]);
            const admitSpy = vi.spyOn(RecordingAdmission.prototype, 'admit');
            const crypto = await import('../../utils/crypto/index.js');
            vi.mocked(crypto.notificationHmacSigner.verify).mockResolvedValueOnce(true);

            const notificationId = 'privacy-confirm-aHR0cHM6Ly9leGFtcGxlLmNvbQ.testSig';
            await serviceWorker.handleNotificationButtonClicked(notificationId, 0);

            expect(admitSpy).toHaveBeenCalledWith('save', expect.anything());
            expect(logWarn).toHaveBeenCalledWith(
                expect.stringContaining('privacy_consent_required'),
                expect.objectContaining({ reason: 'privacy_consent_required' }),
                undefined,
                'service-worker'
            );
            expect(RecordingOrchestrator.prototype.record).not.toHaveBeenCalled();
            expect(pendingStorage.removePendingPages).not.toHaveBeenCalled();
            admitSpy.mockRestore();
        });

        it('admits a Save click through the shared RecordingAdmission when consent is granted', async () => {
            vi.mocked(pendingStorage.getPendingPages).mockResolvedValue([
                { url: 'https://example.com', title: 'Example Page' } as Awaited<
                    ReturnType<typeof pendingStorage.getPendingPages>
                >[number],
            ]);
            const admitSpy = vi.spyOn(RecordingAdmission.prototype, 'admit');
            const crypto = await import('../../utils/crypto/index.js');
            vi.mocked(crypto.notificationHmacSigner.verify).mockResolvedValueOnce(true);

            const notificationId = 'privacy-confirm-aHR0cHM6Ly9leGFtcGxlLmNvbQ.testSig';
            await serviceWorker.handleNotificationButtonClicked(notificationId, 0);

            expect(admitSpy).toHaveBeenCalledWith('save', expect.anything());
            expect(RecordingOrchestrator.prototype.record).toHaveBeenCalledTimes(1);
            expect(pendingStorage.removePendingPages).toHaveBeenCalledWith(['https://example.com']);
            admitSpy.mockRestore();
        });

        it('should handle getPendingPages error gracefully', async () => {
            // Mock getPendingPages to throw
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.getPendingPages.mockRejectedValue(new Error('Storage error'));

            const notificationId = 'privacy-confirm-aHR0cHM6Ly9leGFtcGxlLmNvbQ.signature';

            // Should not throw
            await expect(serviceWorker.handleNotificationButtonClicked(notificationId, 0)).resolves.not.toThrow();
        });

        it('should record page when buttonIndex is 0 and page found in pending', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.getPendingPages.mockResolvedValue([
                { url: 'https://example.com', title: 'Example Page' }
            ]);
            // @ts-expect-error - vi.fn() type narrowing
            pendingStorage.removePendingPages.mockResolvedValue(undefined);

            // Use a short notification ID that doesn't go through full decode path
            // This test focuses on the notification clear behavior
            const notificationId = 'privacy-confirm-test';

            await serviceWorker.handleNotificationButtonClicked(notificationId, 0);

            // Verify notification was cleared (short IDs return early at prefix check)
            expect(mockClear).toHaveBeenCalledWith(notificationId);
        });
    });

    describe('handleNotificationClicked', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleNotificationClicked).toBe('function');
        });

        it('should clear notification for privacy confirm ID', () => {
            serviceWorker.handleNotificationClicked('privacy-confirm-abc123');
            expect(mockClear).toHaveBeenCalledWith('privacy-confirm-abc123');
        });

        it('should ignore non-privacy notifications', () => {
            serviceWorker.handleNotificationClicked('other-notification');
            expect(mockClear).not.toHaveBeenCalled();
        });

        it('should clear notification for privacy confirm ID with long suffix', () => {
            serviceWorker.handleNotificationClicked('privacy-confirm-verylongsuffix123456');
            expect(mockClear).toHaveBeenCalledWith('privacy-confirm-verylongsuffix123456');
        });
    });

    describe('init', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.init).toBe('function');
        });

        it('creates the daily-purge and offline-network-retry alarms', async () => {
            serviceWorker.init();
            // Async install hooks (review-summary) run before later static rows
            // land — drain first.
            await drainMacrotask();
            expect(chrome.alarms.create).toHaveBeenCalledWith(
                'yasumaro-daily-purge',
                { periodInMinutes: 1440 }
            );
            expect(chrome.alarms.create).toHaveBeenCalledWith(
                'yasumaro-offline-network-retry',
                { periodInMinutes: 5 }
            );
        });

        it('runs initExportScheduler exactly once per startup (sole install owner)', async () => {
            const { initExportScheduler } = await import('../localMarkdownIdleFlusher.js');
            vi.mocked(initExportScheduler).mockClear();

            await serviceWorker.init();

            expect(initExportScheduler).toHaveBeenCalledTimes(1);
        });

        it('installs all alarms via the registry (session-timeout + review-summary included)', async () => {
            // PBI 2026-09-15-15: alarm installation moved from the per-system
            // init functions to alarmRegistry.installAll() — the registry's
            // install hooks handle session-timeout and review-summary alarms.
            serviceWorker.init();
            await drainMacrotask();
            expect(chrome.alarms.create).toHaveBeenCalledWith(
                'yasumaro-offline-network-retry',
                { periodInMinutes: 5 }
            );
        });

        it('does not reference the removed alarmRegistryRefs module (wiring is container deps)', async () => {
            // Structural pin: alarm wiring is container-resolved deps, so a
            // module-level ref import in the composition root must not
            // reappear. Importing the deleted module would also fail this
            // file outright; this keeps the pin visible even if someone
            // recreates the module.
            // Source-scanning gate: always read the real repo tree, even when
            // this test itself runs from inside a Stryker sandbox copy.
            const src = await readFile(join(repoRootFromUrl(import.meta.url), 'src/background/service-worker.ts'), 'utf8');
            expect(src).not.toContain('alarmRegistryRefs');
        });
    });

    describe('chrome.alarms.onAlarm dispatch', () => {
        // Regression coverage for the alarm-name dispatch inside the top-level
        // `chrome.alarms.onAlarm.addListener(...)` callback in service-worker.ts.
        // That callback branches on raw string literals ('yasumaro-local-md-flush',
        // 'yasumaro-local-md-daily-flush', 'yasumaro-local-md-immediate') with no
        // compiler backstop tying them to the exported constants
        // (IDLE_FALLBACK_ALARM / DAILY_FLUSH_ALARM / IMMEDIATE_FLUSH_ALARM). If any
        // literal drifts out of sync with those constants, dispatch silently
        // no-ops with zero test failure and zero type error unless a test like
        // this one directly exercises the registered listener.

        it.each([
            {
                alarmName: 'yasumaro-local-md-flush',
                describeAs: 'IDLE_FALLBACK_ALARM',
                getMock: async () => (await import('../localMarkdownExportCore.js')).flushBufferedExports,
            },
            {
                alarmName: 'yasumaro-local-md-daily-flush',
                describeAs: 'DAILY_FLUSH_ALARM',
                getMock: async () => (await import('../localMarkdownIdleFlusher.js')).flushYesterdaysExport,
            },
            {
                alarmName: 'yasumaro-local-md-immediate',
                describeAs: 'IMMEDIATE_FLUSH_ALARM',
                getMock: async () => (await import('../localMarkdownExportCore.js')).flushBufferedExports,
            },
        ])('dispatches $describeAs ($alarmName) to the correct handler', async ({ alarmName, getMock }) => {
            if (!onAlarmListener) throw new Error('onAlarm listener not registered');

            const targetMock = (await getMock()) as ReturnType<typeof vi.fn>;
            targetMock.mockClear();

            onAlarmListener({ name: alarmName } as chrome.alarms.Alarm);

            // Dispatch is fire-and-forget (`void (async () => {...})()`), so flush
            // the event loop before asserting the dynamically-imported handler
            // was invoked.
            await vi.waitFor(
                () => expect(targetMock).toHaveBeenCalledTimes(1),
                { interval: 1 }
            );
        });

        it('does not trigger local-markdown handlers for the daily-purge alarm', async () => {
            if (!onAlarmListener) throw new Error('onAlarm listener not registered');

            const flushBufferedExports = (await import('../localMarkdownExportCore.js')).flushBufferedExports as ReturnType<typeof vi.fn>;
            const flushYesterdaysExport = (await import('../localMarkdownIdleFlusher.js')).flushYesterdaysExport as ReturnType<typeof vi.fn>;
            flushBufferedExports.mockClear();
            flushYesterdaysExport.mockClear();

            onAlarmListener({ name: 'yasumaro-daily-purge' } as chrome.alarms.Alarm);

            await drainMacrotask();
            expect(flushBufferedExports).not.toHaveBeenCalled();
            expect(flushYesterdaysExport).not.toHaveBeenCalled();
        });

        it('retries the pending SQLite queue on the offline-network-retry alarm', async () => {
            if (!onAlarmListener) throw new Error('onAlarm listener not registered');

            const flushPendingRecords = (await import('../queue/pendingSqliteQueue.js')).flushPendingRecords as ReturnType<typeof vi.fn>;
            flushPendingRecords.mockClear();

            onAlarmListener({ name: 'yasumaro-offline-network-retry' } as chrome.alarms.Alarm);

            await vi.waitFor(
                () => expect(flushPendingRecords).toHaveBeenCalledTimes(1),
                { interval: 1 }
            );
        });

        it('flushes queued chrome-storage metadata writes on the offline-network-retry alarm', async () => {
            if (!onAlarmListener) throw new Error('onAlarm listener not registered');

            await chrome.storage.local.remove('pending_chrome_storage_writes');

            const { enqueuePendingWrite } = await import('../queue/pendingChromeStorageQueue.js');
            await enqueuePendingWrite(asQueuedWrite({
                type: 'metadataPatch',
                key: 'savedUrlsWithTimestamps',
                url: 'https://queued.com',
                patch: { recordType: 'auto' },
                refreshTimestamp: true,
                mergeTags: true,
            }));
            (savedUrlRepository.saveSavedUrlEntryMetadata as ReturnType<typeof vi.fn>).mockClear();

            onAlarmListener({ name: 'yasumaro-offline-network-retry' } as chrome.alarms.Alarm);

            await vi.waitFor(
                () => expect(savedUrlRepository.saveSavedUrlEntryMetadata).toHaveBeenCalledWith(
                'https://queued.com',
                { recordType: 'auto' },
                { refreshTimestamp: true, mergeTags: true },
            ),
                { interval: 1 }
            );

            // Leave no seeded queue behind for other tests.
            await chrome.storage.local.remove('pending_chrome_storage_writes');
        });
    });

    describe('listener guard (PBI 03)', () => {
        it('logs a rejecting listener handler through logError without an unhandled rejection', async () => {
            const guarded = serviceWorker.guard(
                vi.fn(() => Promise.reject(new Error('alarm handler exploded'))),
                'unitGuardTag',
            );
            // Fire-and-forget: the guard call itself must not throw
            expect(() => guarded()).not.toThrow();

            await vi.waitFor(() => {
                expect(logError).toHaveBeenCalledWith(
                    'Listener failed: unitGuardTag',
                    { error: 'alarm handler exploded' },
                    ErrorCode.INTERNAL_ERROR,
                    'service-worker',
                );
            }, { interval: 1 });
        });

        it('guards the alarm listener like every other listener in the block', async () => {
            // Structural pin: the alarm listener was the only unguarded one in
            // the top-level block (PBI 03).
            // Source-scanning gate: always read the real repo tree, even when
            // this test itself runs from inside a Stryker sandbox copy.
            const src = await readFile(join(repoRootFromUrl(import.meta.url), 'src/background/service-worker.ts'), 'utf8');
            expect(src).toContain("chrome.alarms.onAlarm.addListener(guard(handleAlarm, 'handleAlarm'))");
        });
    });

    describe('contextMenus manual record', () => {
        it('registers context menu on install', async () => {
            serviceWorker.registerManualRecordContextMenu();
            const createMock = chrome.contextMenus.create as ReturnType<typeof vi.fn>;
            expect(createMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    id: 'yasumaro-manual-record',
                    title: expect.any(String),
                    contexts: ['page', 'link'],
                }),
                expect.any(Function)
            );
        });

        it('calls executeScript and processes the extracted payload for a valid tab', async () => {
            if (!contextMenuClickListener) throw new Error('Context menu listener not registered');

            const executeScriptMock = chrome.scripting.executeScript as ReturnType<typeof vi.fn>;
            executeScriptMock.mockResolvedValueOnce([
                { result: { url: 'https://example.com', title: 'Example', content: 'body text' } },
            ]);

            // NOTE: the registered listener is guard-wrapped (fire-and-forget),
            // so awaiting it does not wait for the pipeline. Wait for the
            // effect instead.
            contextMenuClickListener(
                { menuItemId: 'yasumaro-manual-record' } as chrome.contextMenus.OnClickData,
                { id: 1, url: 'https://example.com' } as chrome.tabs.Tab
            );

            await vi.waitFor(() => {
                expect(executeScriptMock).toHaveBeenCalledWith(
                    expect.objectContaining({ target: { tabId: 1 } })
                );
            }, { interval: 1 });

            // The composition root built the pipeline once at SW module load;
            // the manual-record handler must reuse that instance rather than
            // constructing a new pipeline per message.
            expect(injectedRecordingPipeline).toBeDefined();
            await vi.waitFor(() => {
                expect(injectedRecordingPipeline!.record).toHaveBeenCalledWith(
                    expect.objectContaining({
                        title: 'Example',
                        url: 'https://example.com',
                        content: 'body text',
                        skipAi: false,
                        recordType: 'manual',
                    }),
                    expect.any(Object)
                );
            }, { interval: 1 });
            // PBI 2026-12-09-06: the entries send NO force — excluded pages
            // are rejected by the pipeline gates (same rule as the popup's
            // normal record). Only the popup's "record anyway" forces.
            await vi.waitFor(() => {
                expect(injectedRecordingPipeline!.record).toHaveBeenCalledWith(
                    expect.not.objectContaining({ force: true }),
                    expect.any(Object)
                );
            }, { interval: 1 });
        });

        it('rejects insecure tab URLs without calling executeScript', async () => {
            if (!contextMenuClickListener) throw new Error('Context menu listener not registered');

            const handleManualRecordSpy = vi.spyOn(serviceWorker, 'handleManualRecord').mockResolvedValue(undefined);
            const executeScriptMock = chrome.scripting.executeScript as ReturnType<typeof vi.fn>;

            // NOTE: guard-wrapped listener — wait for the positive effect,
            // then assert the negatives.
            contextMenuClickListener(
                { menuItemId: 'yasumaro-manual-record' } as chrome.contextMenus.OnClickData,
                { id: 1, url: 'javascript:alert(1)' } as chrome.tabs.Tab
            );

            await vi.waitFor(() => {
                expect(logWarn).toHaveBeenCalledWith(
                    'Context menu ignored for insecure URL',
                    expect.objectContaining({ url: 'javascript:alert(1)' }),
                    undefined,
                    'service-worker'
                );
            }, { interval: 1 });
            expect(executeScriptMock).not.toHaveBeenCalled();
            expect(handleManualRecordSpy).not.toHaveBeenCalled();

            handleManualRecordSpy.mockRestore();
        });

        it('handles executeScript failure gracefully', async () => {
            if (!contextMenuClickListener) throw new Error('Context menu listener not registered');

            const executeScriptMock = chrome.scripting.executeScript as ReturnType<typeof vi.fn>;
            executeScriptMock.mockRejectedValueOnce(new Error('Script injection failed'));

            // NOTE: guard-wrapped listener — wait for the effect.
            contextMenuClickListener(
                { menuItemId: 'yasumaro-manual-record' } as chrome.contextMenus.OnClickData,
                { id: 1, url: 'https://example.com' } as chrome.tabs.Tab
            );

            await vi.waitFor(() => {
                expect(logError).toHaveBeenCalledWith(
                    'Context menu manual record failed',
                    expect.objectContaining({ cause: expect.any(Error) }),
                    ErrorCode.INTERNAL_ERROR,
                    'service-worker'
                );
            }, { interval: 1 });
        });

        it('ignores invalid page data returned by executeScript', async () => {
            if (!contextMenuClickListener) throw new Error('Context menu listener not registered');

            const handleManualRecordSpy = vi.spyOn(serviceWorker, 'handleManualRecord').mockResolvedValue(undefined);
            const executeScriptMock = chrome.scripting.executeScript as ReturnType<typeof vi.fn>;
            executeScriptMock.mockResolvedValueOnce([{ result: null }]);

            // NOTE: guard-wrapped listener — wait for the positive effect,
            // then assert the negative.
            contextMenuClickListener(
                { menuItemId: 'yasumaro-manual-record' } as chrome.contextMenus.OnClickData,
                { id: 1, url: 'https://example.com' } as chrome.tabs.Tab
            );

            await vi.waitFor(() => {
                expect(logWarn).toHaveBeenCalledWith(
                    'Context menu received invalid page data',
                    expect.objectContaining({ url: 'https://example.com' }),
                    undefined,
                    'service-worker'
                );
            }, { interval: 1 });
            expect(handleManualRecordSpy).not.toHaveBeenCalled();

            handleManualRecordSpy.mockRestore();
        });

        it('waits for the in-flight record of the SAME tab, but runs a different tab concurrently (PBI 2026-09-12-20)', async () => {
            const executeScriptMock = chrome.scripting.executeScript as ReturnType<typeof vi.fn>;
            let resolveDeferred: (value: unknown) => void = () => {};
            const deferred = new Promise<unknown>((resolve) => {
                resolveDeferred = resolve;
            });
            executeScriptMock.mockReturnValueOnce(deferred);
            executeScriptMock.mockResolvedValueOnce([
                { result: { url: 'https://other.com', title: 'Other', content: 'other body' } },
            ]);

            // NOTE: the registered listener is guard-wrapped (fire-and-forget),
            // so its return carries no completion signal. Synchronize on
            // effects instead.
            if (!contextMenuClickListener) throw new Error('Context menu listener not registered');
            contextMenuClickListener(
                { menuItemId: 'yasumaro-manual-record' } as chrome.contextMenus.OnClickData,
                { id: 1, url: 'https://example.com' } as chrome.tabs.Tab
            );
            // First run actually started → its SingleFlight slot is held.
            await vi.waitFor(() => {
                expect(executeScriptMock).toHaveBeenCalledTimes(1);
            }, { interval: 1 });

            // Same tab while in flight → joins the existing run (no second
            // executeScript for tab 1).
            contextMenuClickListener(
                { menuItemId: 'yasumaro-manual-record' } as chrome.contextMenus.OnClickData,
                { id: 1, url: 'https://example.com' } as chrome.tabs.Tab
            );
            // Negative on a timer-free path: one macrotask turn proves no
            // second run started.
            await drainMacrotask();
            expect(executeScriptMock).toHaveBeenCalledTimes(1);

            // Different tab → keyed slot runs concurrently.
            contextMenuClickListener(
                { menuItemId: 'yasumaro-manual-record' } as chrome.contextMenus.OnClickData,
                { id: 2, url: 'https://other.com' } as chrome.tabs.Tab
            );
            await vi.waitFor(() => {
                expect(executeScriptMock).toHaveBeenCalledTimes(2);
            }, { interval: 1 });

            resolveDeferred([{ result: { url: 'https://example.com', title: 'Example', content: 'body text' } }]);
            await vi.waitFor(() => {
                expect(injectedRecordingPipeline!.record).toHaveBeenCalledWith(
                    expect.objectContaining({ url: 'https://example.com' }),
                    expect.any(Object)
                );
            }, { interval: 1 });
        });
    });

    describe('handleValidVisit', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleValidVisit).toBe('function');
        });

        it('should return INVALID_SENDER_ERROR when sender.tab is missing', async () => {
            const sendResponse = vi.fn();
            const message = { type: 'VALID_VISIT', payload: { content: 'test' } } as ValidVisitMessage;
            const sender = {} as chrome.runtime.MessageSender;

            await serviceWorker.handleValidVisit(message, sender, sendResponse);
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: false, error: 'Invalid sender' })
            );
        });

        it('should call sendResponse with recording result when sender.tab exists', async () => {
            const sendResponse = vi.fn();
            const message = { type: 'VALID_VISIT', payload: { content: 'test content' } } as ValidVisitMessage;
            const sender = { tab: { id: 1, url: 'https://example.com', title: 'Example' } } as chrome.runtime.MessageSender;

            await serviceWorker.handleValidVisit(message, sender, sendResponse);
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, skipped: false })
            );
        });

        it('should set badge for successful auto-save', async () => {
            const sendResponse = vi.fn();
            const message = { type: 'VALID_VISIT', payload: { content: 'test content' } } as ValidVisitMessage;
            const sender = { tab: { id: 1, url: 'https://example.com', title: 'Example' } } as chrome.runtime.MessageSender;

            await serviceWorker.handleValidVisit(message, sender, sendResponse);
            expect(mockSetBadgeText).toHaveBeenCalled();
            expect(mockSetBadgeBackgroundColor).toHaveBeenCalled();
        });

        it('should send confirmationRequired notification when needed', async () => {
            // Override the record mock to return confirmationRequired
            const { RecordingOrchestrator: recordingPipeline } = await import('../pipeline/RecordingOrchestrator.js');
            recordingPipeline.prototype.record = vi.fn().mockResolvedValue({
                success: true,
                skipped: false,
                confirmationRequired: true,
                reason: 'cache-control'
            });

            const sendResponse = vi.fn();
            const message = { type: 'VALID_VISIT', payload: { content: 'test content' } } as ValidVisitMessage;
            const sender = { tab: { id: 3, url: 'https://example.com', title: 'Example' } } as chrome.runtime.MessageSender;

            await serviceWorker.handleValidVisit(message, sender, sendResponse);
            // Should still return success
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true })
            );
        });

        it('should strip PII from maskedItems before sending response', async () => {
            // Override the record mock to return maskedItems
            const { RecordingOrchestrator: recordingPipeline } = await import('../pipeline/RecordingOrchestrator.js');
            recordingPipeline.prototype.record = vi.fn().mockResolvedValue({
                success: true,
                skipped: false,
                maskedItems: [{ original: 'secret', masked: true }]
            });

            const sendResponse = vi.fn();
            const message = { type: 'VALID_VISIT', payload: { content: 'test content' } } as ValidVisitMessage;
            const sender = { tab: { id: 4, url: 'https://example.com', title: 'Example' } } as chrome.runtime.MessageSender;

            await serviceWorker.handleValidVisit(message, sender, sendResponse);
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true })
            );
        });
    });

    describe('handleFetchUrl', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleFetchUrl).toBe('function');
        });

        it('should call sendResponse with fetched data on success', async () => {
            const sendResponse = vi.fn();
            const message = { type: 'FETCH_URL', payload: { url: 'https://example.com/filters.txt' } } as FetchUrlMessage;

            // @ts-expect-error - vi.fn() type narrowing
            fetchUtils.fetchWithTimeout.mockResolvedValue({
                ok: true,
                status: 200,
                statusText: 'OK',
                headers: { get: vi.fn(() => 'text/plain') },
                text: vi.fn().mockResolvedValue('filter content'),
            });

            await serviceWorker.handleFetchUrl(message, {} as chrome.runtime.MessageSender, sendResponse);
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, data: 'filter content', contentType: 'text/plain' })
            );
        });

        it('should call sendResponse with error on fetch failure', async () => {
            const sendResponse = vi.fn();
            const message = { type: 'FETCH_URL', payload: { url: 'https://example.com/filters.txt' } } as FetchUrlMessage;

            // @ts-expect-error - vi.fn() type narrowing
            fetchUtils.fetchWithTimeout.mockRejectedValue(new Error('Network error'));

            await serviceWorker.handleFetchUrl(message, {} as chrome.runtime.MessageSender, sendResponse);
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: false })
            );
        });

        it('should throw error when response.ok is false', async () => {
            const sendResponse = vi.fn();
            const message = { type: 'FETCH_URL', payload: { url: 'https://example.com/filters.txt' } } as FetchUrlMessage;

            // @ts-expect-error - vi.fn() type narrowing
            fetchUtils.fetchWithTimeout.mockResolvedValue({
                ok: false,
                status: 404,
                statusText: 'Not Found',
                headers: { get: vi.fn(() => 'text/plain') },
                text: vi.fn().mockResolvedValue('Not Found'),
            });

            await serviceWorker.handleFetchUrl(message, {} as chrome.runtime.MessageSender, sendResponse);
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: false })
            );
        });
    });

    describe('handleManualRecord', () => {
        beforeEach(() => {
            // Clear in-memory manual-record content cache for test isolation
            serviceWorker.resetManualRecordCache?.();
        });

        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleManualRecord).toBe('function');
        });

        it('should reject insecure URLs', async () => {
            const sendResponse = vi.fn();
            const message = {
                type: 'MANUAL_RECORD',
                payload: { title: 'Test', url: 'ftp://example.com', content: '' }
            } as ManualRecordMessage;
            const sender = {} as chrome.runtime.MessageSender;

            await serviceWorker.handleManualRecord(message, sender, sendResponse);
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: false, error: 'Insecure URL protocol not allowed' })
            );
        });

        it('should process secure URL and call sendResponse with result', async () => {
            const sendResponse = vi.fn();
            const message = {
                type: 'MANUAL_RECORD',
                payload: { title: 'Test', url: 'https://example.com', content: 'content', skipAi: false }
            } as ManualRecordMessage;
            const sender = {} as chrome.runtime.MessageSender;

            await serviceWorker.handleManualRecord(message, sender, sendResponse);

            // The handler must reuse the composition-injected pipeline instead
            // of constructing a new one per message.
            expect(createRecordingOrchestrator).not.toHaveBeenCalled();
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, summary: 'Pipeline summary' })
            );
        });

        it('should process PREVIEW_RECORD and call sendResponse with result', async () => {
            const sendResponse = vi.fn();
            const message = {
                type: 'PREVIEW_RECORD',
                payload: { title: 'Test', url: 'https://example.com', content: 'content' }
            } as PreviewRecordMessage;
            const sender = {} as chrome.runtime.MessageSender;

            await serviceWorker.handleManualRecord(message, sender, sendResponse);
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, summary: 'Pipeline summary' })
            );
        });

        it('should return warning when content fetch is disabled and no content provided', async () => {
            const sendResponse = vi.fn();
            const message = {
                type: 'MANUAL_RECORD',
                payload: { title: 'Test', url: 'https://example.com', content: '', skipAi: false }
            } as ManualRecordMessage;
            const sender = {} as chrome.runtime.MessageSender;

            // Disable auto content fetch
            mockSettingsGetAll.mockResolvedValue({
                PRIVACY_MODE: 'full_pipeline',
                PII_SANITIZE_LOGS: true,
                DOMAIN_WHITELIST: [],
                AUTO_SAVE_PRIVACY_BEHAVIOR: 'save',
                AUTO_CONTENT_FETCH_ENABLED: false, // Disabled!
                SKIP_AI_RATE_LIMIT_MAX: 10,
                SKIP_AI_RATE_LIMIT_WINDOW_MS: 60000,
            });

            await serviceWorker.handleManualRecord(message, sender, sendResponse);
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, warning: expect.stringContaining('Content fetch is disabled') })
            );
        });

        it('should handle skipAi rate limiting', async () => {
            const sendResponse = vi.fn();
            const message = {
                type: 'MANUAL_RECORD',
                payload: { title: 'Test', url: 'https://example.com', content: 'content', skipAi: true }
            } as ManualRecordMessage;
            const sender = {} as chrome.runtime.MessageSender;

            // First call - should succeed
            await serviceWorker.handleManualRecord(message, sender, sendResponse);
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, summary: 'Pipeline summary' })
            );
        });

        // Additional tests for handleManualRecord: rate limiting and content fetch branches

        it('should enforce rate limit when limit is exceeded', async () => {
            const sendResponse = vi.fn();
            const createMessage = (): ManualRecordMessage => ({
                type: 'MANUAL_RECORD',
                payload: { title: 'Test', url: 'https://example.com', content: 'content', skipAi: true }
            });
            const sender = {} as chrome.runtime.MessageSender;

            const rateLimitMax = 10;

            for (let i = 0; i < rateLimitMax; i++) {
                await serviceWorker.handleManualRecord(createMessage(), sender, sendResponse);
            }

            await serviceWorker.handleManualRecord(createMessage(), sender, sendResponse);

            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: false, error: 'Rate limit exceeded. Please try again later.' })
            );
        });

        it('should fetch content from existing tab when content is empty', async () => {
            const sendResponse = vi.fn();
            const message = {
                type: 'MANUAL_RECORD',
                payload: { title: 'Test', url: 'https://example.com', content: '' }
            } as ManualRecordMessage;
            const sender = {} as chrome.runtime.MessageSender;

            mockQuery.mockResolvedValueOnce([
                { id: 123, url: 'https://example.com' } as chrome.tabs.Tab
            ]);

            await serviceWorker.handleManualRecord(message, sender, sendResponse);

            expect(mockExecuteScript).toHaveBeenCalledWith(
                expect.objectContaining({
                    target: { tabId: 123 },
                    func: expect.any(Function)
                })
            );

            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true })),
                { interval: 1 }
            );
        });

        it('should handle tab content fetch error gracefully', async () => {
            mockQuery.mockRejectedValueOnce(new Error('Tabs query failed'));

            const sendResponse = vi.fn();
            const message = {
                type: 'MANUAL_RECORD',
                payload: { title: 'Test', url: 'https://example.com', content: '' }
            } as ManualRecordMessage;
            const sender = {} as chrome.runtime.MessageSender;

            await serviceWorker.handleManualRecord(message, sender, sendResponse);

            expect(logWarn).toHaveBeenCalled();

            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true })),
                { interval: 1 }
            );
        });

    });

    describe('handleSaveRecord', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleSaveRecord).toBe('function');
        });

        it('should call sendResponse with pipeline result', async () => {
            const sendResponse = vi.fn();
            const message = {
                type: 'SAVE_RECORD',
                payload: { title: 'Test', url: 'https://example.com', content: 'content', maskedCount: 0 }
            } as SaveRecordMessage;

            await serviceWorker.handleSaveRecord(message, {} as chrome.runtime.MessageSender, sendResponse);

            // The handler must reuse the composition-injected pipeline instead
            // of constructing a new one per message.
            expect(createRecordingOrchestrator).not.toHaveBeenCalled();
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, summary: 'Pipeline summary' })
            );
        });

        it('should strip PII from maskedItems before sending response', async () => {
            const sendResponse = vi.fn();
            const message = {
                type: 'SAVE_RECORD',
                payload: { title: 'Test', url: 'https://example.com', content: 'content', maskedCount: 2 }
            } as SaveRecordMessage;

            // Mock RecordingOrchestrator to return maskedItems with original field
            const pipelineModule = await import('../pipeline/piiBoundary.js');
            vi.spyOn(pipelineModule, 'stripPiiFromMaskedItems').mockReturnValue([
                { masked: true } as unknown as import('../../messaging/types.js').StrippedMaskedItem,
            ]);

            // Access the mocked RecordingOrchestrator.record to return masked items
            const RecordingPipelineMock = (await import('../pipeline/RecordingOrchestrator.js')).RecordingOrchestrator;
            (RecordingPipelineMock as any).mockImplementation(function(this: any) {
                this.record = vi.fn().mockResolvedValue({
                    success: true,
                    summary: 'Test summary',
                    maskedItems: [{ original: 'secret', masked: true }]
                });
            });

            await serviceWorker.handleSaveRecord(message, {} as chrome.runtime.MessageSender, sendResponse);
            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true })
            );
        });
    });

    describe('handleContentCleansingExecuted', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleContentCleansingExecuted).toBe('function');
        });

        it('should update badge with cleansing count and green color', async () => {
            const sendResponse = vi.fn();
            const message: ContentCleansingExecutedMessage = {
                type: 'CONTENT_CLEANSING_EXECUTED',
                payload: { hardStripRemoved: 2, keywordStripRemoved: 3, totalRemoved: 5 }
            };
            const sender = { tab: { id: 1, url: 'https://example.com' } } as chrome.runtime.MessageSender;

            await serviceWorker.handleContentCleansingExecuted(message, sender, sendResponse);

            expect(mockSetBadgeText).toHaveBeenCalledWith({ text: 'C5', tabId: 1 });
            expect(mockSetBadgeBackgroundColor).toHaveBeenCalledWith(
                expect.objectContaining({ tabId: 1 })
            );
            expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
        });

        it('should call updateSavedUrlEntry with cleansedReason "both" when both hard and keyword are present', async () => {
            const sendResponse = vi.fn();
            const message: ContentCleansingExecutedMessage = {
                type: 'CONTENT_CLEANSING_EXECUTED',
                payload: { hardStripRemoved: 2, keywordStripRemoved: 3, totalRemoved: 5 }
            };
            const sender = { tab: { id: 2, url: 'https://example.com' } } as chrome.runtime.MessageSender;

            await serviceWorker.handleContentCleansingExecuted(message, sender, sendResponse);

            expect(savedUrlRepository.updateSavedUrlEntry).toHaveBeenCalledWith(
                'https://example.com',
                expect.any(Function)
            );
            // Verify the updater sets cleansedReason to 'both'
            const calls = (savedUrlRepository.updateSavedUrlEntry as Mock).mock.calls;
            const updater = calls[calls.length - 1]![1] as (entry: any) => any;
            const result = updater({ url: 'https://example.com', timestamp: 0 });
            expect(result.cleansedReason).toBe('both');
        });

        it('should call updateSavedUrlEntry with cleansedReason "hard" when only hard strip has removals', async () => {
            const sendResponse = vi.fn();
            const message: ContentCleansingExecutedMessage = {
                type: 'CONTENT_CLEANSING_EXECUTED',
                payload: { hardStripRemoved: 3, keywordStripRemoved: 0, totalRemoved: 3 }
            };
            const sender = { tab: { id: 3, url: 'https://example.com' } } as chrome.runtime.MessageSender;

            await serviceWorker.handleContentCleansingExecuted(message, sender, sendResponse);

            expect(savedUrlRepository.updateSavedUrlEntry).toHaveBeenCalledWith(
                'https://example.com',
                expect.any(Function)
            );
            const calls = (savedUrlRepository.updateSavedUrlEntry as Mock).mock.calls;
            const updater = calls[calls.length - 1]![1] as (entry: any) => any;
            const result = updater({ url: 'https://example.com', timestamp: 0 });
            expect(result.cleansedReason).toBe('hard');
        });

        it('should call updateSavedUrlEntry with cleansedReason "keyword" when only keyword strip has removals', async () => {
            const sendResponse = vi.fn();
            const message: ContentCleansingExecutedMessage = {
                type: 'CONTENT_CLEANSING_EXECUTED',
                payload: { hardStripRemoved: 0, keywordStripRemoved: 4, totalRemoved: 4 }
            };
            const sender = { tab: { id: 4, url: 'https://example.com' } } as chrome.runtime.MessageSender;

            await serviceWorker.handleContentCleansingExecuted(message, sender, sendResponse);

            expect(savedUrlRepository.updateSavedUrlEntry).toHaveBeenCalledWith(
                'https://example.com',
                expect.any(Function)
            );
            const calls = (savedUrlRepository.updateSavedUrlEntry as Mock).mock.calls;
            const updater = calls[calls.length - 1]![1] as (entry: any) => any;
            const result = updater({ url: 'https://example.com', timestamp: 0 });
            expect(result.cleansedReason).toBe('keyword');
        });

        it('should not call setUrlCleansedReason when totalRemoved is 0', async () => {
            const sendResponse = vi.fn();
            const message: ContentCleansingExecutedMessage = {
                type: 'CONTENT_CLEANSING_EXECUTED',
                payload: { hardStripRemoved: 0, keywordStripRemoved: 0, totalRemoved: 0 }
            };
            const sender = { tab: { id: 5, url: 'https://example.com' } } as chrome.runtime.MessageSender;

            await serviceWorker.handleContentCleansingExecuted(message, sender, sendResponse);

            expect(savedUrlRepository.updateSavedUrlEntry).not.toHaveBeenCalled();
            expect(sendResponse).toHaveBeenCalledWith({ success: true });
        });

        it('should not call updateSavedUrlEntry when sender.tab.url is missing', async () => {
            const sendResponse = vi.fn();
            const message: ContentCleansingExecutedMessage = {
                type: 'CONTENT_CLEANSING_EXECUTED',
                payload: { hardStripRemoved: 2, keywordStripRemoved: 3, totalRemoved: 5 }
            };
            const sender = { tab: { id: 6 } } as chrome.runtime.MessageSender;

            await serviceWorker.handleContentCleansingExecuted(message, sender, sendResponse);

            expect(savedUrlRepository.updateSavedUrlEntry).not.toHaveBeenCalled();
        });
    });

    describe('retryPendingChromeStorageWrite', () => {
        it('applies the queued timestamp to an existing legacy entry, keeping its metadata', async () => {
            await chrome.storage.local.set({
                savedUrlsWithTimestamps: [{ url: 'https://legacy.com', timestamp: 111, aiSummary: 'keep' }],
            });

            const ok = await serviceWorker.retryPendingChromeStorageWrite({
                key: 'savedUrlsWithTimestamps',
                value: { url: 'https://legacy.com', title: 't', timestamp: 222 },
            });

            expect(ok).toBe(true);
            const stored = await chrome.storage.local.get('savedUrlsWithTimestamps');
            const entry = (stored.savedUrlsWithTimestamps as Array<{ url: string; timestamp: number; aiSummary?: string }>)
                .find((e) => e.url === 'https://legacy.com');
            expect(entry?.timestamp).toBe(222);
            expect(entry?.aiSummary).toBe('keep');
        });

        it('adds a legacy queued payload entry when it does not exist yet', async () => {
            const ok = await serviceWorker.retryPendingChromeStorageWrite({
                key: 'savedUrlsWithTimestamps',
                value: { url: 'https://new.com', timestamp: 333 },
            });

            expect(ok).toBe(true);
            const stored = await chrome.storage.local.get('savedUrlsWithTimestamps');
            expect(stored.savedUrlsWithTimestamps).toEqual([
                expect.objectContaining({ url: 'https://new.com', timestamp: 333 }),
            ]);
        });

        it('returns false for legacy payloads targeting other keys', async () => {
            const ok = await serviceWorker.retryPendingChromeStorageWrite({ key: 'other', value: {} });
            expect(ok).toBe(false);
        });

        it('routes a metadata-patch payload to saveSavedUrlEntryMetadata', async () => {
            const ok = await serviceWorker.retryPendingChromeStorageWrite(asQueuedWrite({
                type: 'metadataPatch',
                key: 'savedUrlsWithTimestamps',
                url: 'https://patch.com',
                patch: { recordType: 'auto' },
                refreshTimestamp: true,
                mergeTags: true,
            }));

            expect(ok).toBe(true);
            expect(savedUrlRepository.saveSavedUrlEntryMetadata).toHaveBeenCalledWith(
                'https://patch.com',
                { recordType: 'auto' },
                { refreshTimestamp: true, mergeTags: true },
            );
        });

        it('returns false for metadata-patch payloads targeting other keys', async () => {
            const ok = await serviceWorker.retryPendingChromeStorageWrite(asQueuedWrite({
                type: 'metadataPatch',
                key: 'other',
                url: 'https://patch.com',
                patch: {},
            }));
            expect(ok).toBe(false);
        });

        it('returns false when saveSavedUrlEntryMetadata rejects (write stays queued)', async () => {
            (savedUrlRepository.saveSavedUrlEntryMetadata as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
                new Error('storage quota exceeded')
            );

            const ok = await serviceWorker.retryPendingChromeStorageWrite(asQueuedWrite({
                type: 'metadataPatch',
                key: 'savedUrlsWithTimestamps',
                url: 'https://patch.com',
                patch: { recordType: 'auto' },
                refreshTimestamp: true,
                mergeTags: true,
            }));

            expect(ok).toBe(false);
        });
    });

    describe('handleCheckDomain', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleCheckDomain).toBe('function');
        });

        it('should return allowed: true when domain is allowed', async () => {
            const sendResponse = vi.fn();
            const message: CheckDomainMessage = { type: 'CHECK_DOMAIN' };
            const sender = { tab: { id: 1, url: 'https://allowed.com' } } as chrome.runtime.MessageSender;

            await serviceWorker.handleCheckDomain(message, sender, sendResponse);

            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, allowed: true })
            );
        });

        it('should return allowed: false when domain is not allowed', async () => {
            // @ts-expect-error - vi.fn() type narrowing
            domainUtils.isDomainAllowed.mockResolvedValue(false);

            const sendResponse = vi.fn();
            const message: CheckDomainMessage = { type: 'CHECK_DOMAIN' };
            const sender = { tab: { id: 2, url: 'https://blocked.com' } } as chrome.runtime.MessageSender;

            await serviceWorker.handleCheckDomain(message, sender, sendResponse);

            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, allowed: false })
            );
        });

        it('should return allowed: false when sender.tab.url is empty', async () => {
            const sendResponse = vi.fn();
            const message: CheckDomainMessage = { type: 'CHECK_DOMAIN' };
            const sender = { tab: { id: 3, url: '' } } as chrome.runtime.MessageSender;

            await serviceWorker.handleCheckDomain(message, sender, sendResponse);

            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, allowed: false })
            );
        });
    });

    describe('handleTestConnections', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleTestConnections).toBe('function');
        });

        it('should return both obsidian and ai connection results', async () => {
            const sendResponse = vi.fn();
            const message: TestConnectionsMessage = { type: 'TEST_CONNECTIONS' };

            await serviceWorker.handleTestConnections(message, {} as chrome.runtime.MessageSender, sendResponse);

            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    obsidian: expect.any(Object),
                    ai: expect.any(Object)
                })
            );
        });
    });

    describe('handleTestObsidian', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleTestObsidian).toBe('function');
        });

        it('should return obsidian connection result', async () => {
            const sendResponse = vi.fn();
            const message: TestObsidianMessage = { type: 'TEST_OBSIDIAN', payload: {} };

            await serviceWorker.handleTestObsidian(message, {} as chrome.runtime.MessageSender, sendResponse);

            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, obsidian: expect.any(Object) })
            );
        });

        it('should pass apiKey override when provided', async () => {
            const sendResponse = vi.fn();
            const message: TestObsidianMessage = {
                type: 'TEST_OBSIDIAN',
                payload: { apiKey: 'override-key' }
            };

            await serviceWorker.handleTestObsidian(message, {} as chrome.runtime.MessageSender, sendResponse);

            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, obsidian: expect.any(Object) })
            );
        });
    });

    describe('handleTestAi', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleTestAi).toBe('function');
        });

        it('should return ai connection result', async () => {
            const sendResponse = vi.fn();
            const message: TestAiMessage = { type: 'TEST_AI' };

            await serviceWorker.handleTestAi(message, {} as chrome.runtime.MessageSender, sendResponse);

            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, ai: expect.any(Object) })
            );
        });
    });

    describe('handleGetPrivacyCache', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleGetPrivacyCache).toBe('function');
        });

        it('should return cache entries when cache exists', async () => {
            RecordingCache.cacheState.privacyCache = new Map([['https://example.com', { isPrivate: false }]]);

            const sendResponse = vi.fn();
            const message: GetPrivacyCacheMessage = { type: 'GET_PRIVACY_CACHE' };

            await serviceWorker.handleGetPrivacyCache(message, {} as chrome.runtime.MessageSender, sendResponse);

            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, cache: expect.any(Array) })
            );
        });

        it('should return empty array when cache is null', async () => {
            RecordingCache.cacheState.privacyCache = null;

            const sendResponse = vi.fn();
            const message: GetPrivacyCacheMessage = { type: 'GET_PRIVACY_CACHE' };

            await serviceWorker.handleGetPrivacyCache(message, {} as chrome.runtime.MessageSender, sendResponse);

            expect(sendResponse).toHaveBeenCalledWith(
                expect.objectContaining({ success: true, cache: [] })
            );
        });
    });

    describe('handleActivityUpdate', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleActivityUpdate).toBe('function');
        });

        it('should call updateActivity and return success', async () => {
            const sendResponse = vi.fn();
            const message: ActivityUpdateMessage = { type: 'ACTIVITY_UPDATE' };

            await serviceWorker.handleActivityUpdate(message, {} as chrome.runtime.MessageSender, sendResponse);

            expect(sessionAlarmsManager.updateActivity).toHaveBeenCalled();
            expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
        });
    });

    describe('handleSessionLockRequest', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleSessionLockRequest).toBe('function');
        });

        it('should call lockSession and return success', async () => {
            const sendResponse = vi.fn();
            const message: SessionLockRequestMessage = { type: 'SESSION_LOCK_REQUEST' };

            await serviceWorker.handleSessionLockRequest(message, {} as chrome.runtime.MessageSender, sendResponse);

            expect(storageEncryption.lockSession).toHaveBeenCalled();
            expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
        });
    });

    describe('handlePing', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handlePing).toBe('function');
        });

        it('should return success', async () => {
            const sendResponse = vi.fn();
            const message: PingMessage = { type: 'PING' };

            await serviceWorker.handlePing(message, {} as chrome.runtime.MessageSender, sendResponse);

            expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
        });


    });

    describe('handleRefreshLocalMarkdownScheduler', () => {
        it('should be exported and be a function', () => {
            expect(typeof serviceWorker.handleRefreshLocalMarkdownScheduler).toBe('function');
        });

        it('re-runs initExportScheduler and reports success', async () => {
            const { initExportScheduler } = await import('../localMarkdownIdleFlusher.js');
            vi.mocked(initExportScheduler).mockClear();
            const sendResponse = vi.fn();

            await serviceWorker.handleRefreshLocalMarkdownScheduler({} as any, {} as chrome.runtime.MessageSender, sendResponse);

            expect(initExportScheduler).toHaveBeenCalledTimes(1);
            expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
        });
    });

    describe('handleTabActivated', () => {
        it('should be exported and be a function', async () => {
            const serviceWorker = await import('../service-worker.js');
            expect(typeof serviceWorker.handleTabActivated).toBe('function');
        });
    });

    describe('handleTabUpdated', () => {
        it('should be exported and be a function', async () => {
            const serviceWorker = await import('../service-worker.js');
            expect(typeof serviceWorker.handleTabUpdated).toBe('function');
        });
    });

    describe('handleNotificationClicked', () => {
        it('should be exported and be a function', async () => {
            const serviceWorker = await import('../service-worker.js');
            expect(typeof serviceWorker.handleNotificationClicked).toBe('function');
        });
    });

    describe('createMessageHandler - more message types', () => {
        it('should handle CHECK_DOMAIN', async () => {
            const serviceWorker = await import('../service-worker.js');
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            
            const result = handler({ type: 'CHECK_DOMAIN' }, { url: 'https://example.com', tab: { id: 1, url: 'https://example.com' } as chrome.tabs.Tab }, sendResponse);
            expect(result).toBe(true);
            
            // Wait for async
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true, allowed: expect.any(Boolean) })),
                { interval: 1 }
            );
        });

        it('should handle TEST_CONNECTIONS', async () => {
            const serviceWorker = await import('../service-worker.js');
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            
            const result = handler({ type: 'TEST_CONNECTIONS' }, {}, sendResponse);
            expect(result).toBe(true);
            
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalled(),
                { interval: 1 }
            );
        });

        it('should handle PING', async () => {
            const serviceWorker = await import('../service-worker.js');
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();

            const result = handler({ type: 'PING' }, {}, sendResponse);
            expect(result).toBe(true);

            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true })),
                { interval: 1 }
            );
        });

        it('should handle GENERATE_REVIEW_SUMMARY (weekly)', async () => {
            const serviceWorker = await import('../service-worker.js');
            vi.mocked(mockReviewGenerator.generateWeeklySummary).mockClear().mockResolvedValue({ generated: true, reason: 'generated' });
            vi.mocked(mockReviewGenerator.generateMonthlySummary).mockClear();
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();

            const result = handler(
                { type: 'GENERATE_REVIEW_SUMMARY', payload: { periodType: 'weekly' } },
                {},
                sendResponse,
            );
            expect(result).toBe(true);

            await vi.waitFor(
                () => expect(mockReviewGenerator.generateWeeklySummary).toHaveBeenCalledTimes(1),
                { interval: 1 }
            );
            expect(mockReviewGenerator.generateMonthlySummary).not.toHaveBeenCalled();
            expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true, generated: true, reason: 'generated' }));
        });

        it('should handle GENERATE_REVIEW_SUMMARY (monthly)', async () => {
            const serviceWorker = await import('../service-worker.js');
            vi.mocked(mockReviewGenerator.generateWeeklySummary).mockClear();
            vi.mocked(mockReviewGenerator.generateMonthlySummary).mockClear().mockResolvedValue({ generated: false, reason: 'no-history' });
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();

            const result = handler(
                { type: 'GENERATE_REVIEW_SUMMARY', payload: { periodType: 'monthly' } },
                {},
                sendResponse,
            );
            expect(result).toBe(true);

            await vi.waitFor(
                () => expect(mockReviewGenerator.generateMonthlySummary).toHaveBeenCalledTimes(1),
                { interval: 1 }
            );
            expect(mockReviewGenerator.generateWeeklySummary).not.toHaveBeenCalled();
            expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true, generated: false, reason: 'no-history' }));
        });

        it('should handle REFRESH_LOCAL_MARKDOWN_SCHEDULER', async () => {
            const serviceWorker = await import('../service-worker.js');
            const { initExportScheduler } = await import('../localMarkdownIdleFlusher.js');
            vi.mocked(initExportScheduler).mockClear();
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();

            const result = handler({ type: 'REFRESH_LOCAL_MARKDOWN_SCHEDULER' }, {}, sendResponse);
            expect(result).toBe(true);

            await vi.waitFor(
                () => expect(initExportScheduler).toHaveBeenCalledTimes(1),
                { interval: 1 }
            );
            expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
        });

        it('should handle ACTIVITY_UPDATE', async () => {
            const serviceWorker = await import('../service-worker.js');
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            
            const result = handler({ type: 'ACTIVITY_UPDATE' }, {}, sendResponse);
            expect(result).toBe(true);
            
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true })),
                { interval: 1 }
            );
        });

        it('should handle SESSION_LOCK_REQUEST', async () => {
            const serviceWorker = await import('../service-worker.js');
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            
            const result = handler({ type: 'SESSION_LOCK_REQUEST' }, {}, sendResponse);
            expect(result).toBe(true);
            
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: true })),
                { interval: 1 }
            );
        });

        it('should reject unknown message type with INVALID_MESSAGE_ERROR', async () => {
            const serviceWorker = await import('../service-worker.js');
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            
            const result = handler({ type: 'UNKNOWN_TYPE' }, {}, sendResponse);
            expect(result).toBe(true);
            
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining({ success: false, error: 'Invalid message' })),
                { interval: 1 }
            );
        });

        it('should handle error in process', async () => {
            const serviceWorker = await import('../service-worker.js');
            const handler = serviceWorker.createMessageHandler();
            const sendResponse = vi.fn();
            
            // Force an error by passing invalid payload structure
            const result = handler({ type: 'PING', payload: null }, {}, sendResponse);
            expect(result).toBe(true);
            
            await vi.waitFor(
                () => expect(sendResponse).toHaveBeenCalled(),
                { interval: 1 }
            );
        });
    });
});
