// src/background/__tests__/recordingPipeline-impl.test.ts
// Tests for RecordingPipeline internal methods and record() path
// Covers: isValidFetchUrl, truncateContentSize, record branches, saveMetadata branches

import { useTimerClock } from '../../../testDir/waitPolicy.js';
import { vi } from 'vitest';
import type { Mock } from 'vitest';

// ─── Mocks (must be before imports) ─────────────────────────────────────────
vi.mock('../../utils/storage/types.js', async () => {
  const actual = await vi.importActual('../../utils/storage/types.js') as any;
  return {
    ...actual,
    getSettings: vi.fn(),
    getAllowedUrls: vi.fn(),
    getSavedUrlsWithTimestamps: vi.fn(),
    setSavedUrlsWithTimestamps: vi.fn(),
    saveSettings: vi.fn(),
    StorageKeys: {
      PRIVACY_MODE: 'PRIVACY_MODE',
      PII_SANITIZE_LOGS: 'PII_SANITIZE_LOGS',
      TAG_SUMMARY_MODE: 'TAG_SUMMARY_MODE',
      AUTO_SAVE_PRIVACY_BEHAVIOR: 'AUTO_SAVE_PRIVACY_BEHAVIOR',
    },
    MAX_URL_SET_SIZE: 10000,
    URL_WARNING_THRESHOLD: 9000,
  };
});
vi.mock('../../utils/storage/defaults.js', async () => {
  const actual = await vi.importActual('../../utils/storage/defaults.js') as any;
  return {
    ...actual,
    getSettings: vi.fn(),
    getAllowedUrls: vi.fn(),
    getSavedUrlsWithTimestamps: vi.fn(),
    setSavedUrlsWithTimestamps: vi.fn(),
    saveSettings: vi.fn(),
    StorageKeys: {
      PRIVACY_MODE: 'PRIVACY_MODE',
      PII_SANITIZE_LOGS: 'PII_SANITIZE_LOGS',
      TAG_SUMMARY_MODE: 'TAG_SUMMARY_MODE',
      AUTO_SAVE_PRIVACY_BEHAVIOR: 'AUTO_SAVE_PRIVACY_BEHAVIOR',
    },
    MAX_URL_SET_SIZE: 10000,
    URL_WARNING_THRESHOLD: 9000,
  };
});
vi.mock('../../utils/storage/encryptionSession.js', async () => {
  const actual = await vi.importActual('../../utils/storage/encryptionSession.js') as any;
  return {
    ...actual,
    getSettings: vi.fn(),
    getAllowedUrls: vi.fn(),
    getSavedUrlsWithTimestamps: vi.fn(),
    setSavedUrlsWithTimestamps: vi.fn(),
    saveSettings: vi.fn(),
    StorageKeys: {
      PRIVACY_MODE: 'PRIVACY_MODE',
      PII_SANITIZE_LOGS: 'PII_SANITIZE_LOGS',
      TAG_SUMMARY_MODE: 'TAG_SUMMARY_MODE',
      AUTO_SAVE_PRIVACY_BEHAVIOR: 'AUTO_SAVE_PRIVACY_BEHAVIOR',
    },
    MAX_URL_SET_SIZE: 10000,
    URL_WARNING_THRESHOLD: 9000,
  };
});
vi.mock('../../utils/storage/savedUrlRepository.js', async () => {
  const actual = await vi.importActual('../../utils/storage/savedUrlRepository.js') as any;
  return {
    ...actual,
    getSettings: vi.fn(),
    getAllowedUrls: vi.fn(),
    getSavedUrlsWithTimestamps: vi.fn(),
    setSavedUrlsWithTimestamps: vi.fn(),
    saveSettings: vi.fn(),
    StorageKeys: {
      PRIVACY_MODE: 'PRIVACY_MODE',
      PII_SANITIZE_LOGS: 'PII_SANITIZE_LOGS',
      TAG_SUMMARY_MODE: 'TAG_SUMMARY_MODE',
      AUTO_SAVE_PRIVACY_BEHAVIOR: 'AUTO_SAVE_PRIVACY_BEHAVIOR',
    },
    MAX_URL_SET_SIZE: 10000,
    URL_WARNING_THRESHOLD: 9000,
  };
});
vi.mock('../../utils/storage/domainFilterCache.js', async () => {
  const actual = await vi.importActual('../../utils/storage/domainFilterCache.js') as any;
  return {
    ...actual,
    getSettings: vi.fn(),
    getAllowedUrls: vi.fn(),
    getSavedUrlsWithTimestamps: vi.fn(),
    setSavedUrlsWithTimestamps: vi.fn(),
    saveSettings: vi.fn(),
    StorageKeys: {
      PRIVACY_MODE: 'PRIVACY_MODE',
      PII_SANITIZE_LOGS: 'PII_SANITIZE_LOGS',
      TAG_SUMMARY_MODE: 'TAG_SUMMARY_MODE',
      AUTO_SAVE_PRIVACY_BEHAVIOR: 'AUTO_SAVE_PRIVACY_BEHAVIOR',
    },
    MAX_URL_SET_SIZE: 10000,
    URL_WARNING_THRESHOLD: 9000,
  };
});
vi.mock('../../utils/storage/quota.js', async () => {
  const actual = await vi.importActual('../../utils/storage/quota.js') as any;
  return {
    ...actual,
    getSettings: vi.fn(),
    getAllowedUrls: vi.fn(),
    getSavedUrlsWithTimestamps: vi.fn(),
    setSavedUrlsWithTimestamps: vi.fn(),
    saveSettings: vi.fn(),
    StorageKeys: {
      PRIVACY_MODE: 'PRIVACY_MODE',
      PII_SANITIZE_LOGS: 'PII_SANITIZE_LOGS',
      TAG_SUMMARY_MODE: 'TAG_SUMMARY_MODE',
      AUTO_SAVE_PRIVACY_BEHAVIOR: 'AUTO_SAVE_PRIVACY_BEHAVIOR',
    },
    MAX_URL_SET_SIZE: 10000,
    URL_WARNING_THRESHOLD: 9000,
  };
});

vi.mock('../../utils/domainUtils.js', () => ({
  isDomainAllowed: vi.fn(),
  isDomainInList: vi.fn(),
  extractDomain: vi.fn(),
}));

vi.mock('../../utils/logger/types.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    LogType: { DEBUG: 'DEBUG', INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR' },
    ErrorCode: { INTERNAL_ERROR: 'INT_001' },
    logError: 'fn',
  }),
);
vi.mock('../../utils/logger/core.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    LogType: { DEBUG: 'DEBUG', INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR' },
    ErrorCode: { INTERNAL_ERROR: 'INT_001' },
    logError: 'fn',
  }),
);
vi.mock('../../utils/logger/api.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    LogType: { DEBUG: 'DEBUG', INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR' },
    ErrorCode: { INTERNAL_ERROR: 'INT_001' },
    logError: 'fn',
  }),
);

vi.mock('../../utils/piiSanitizer.js', () => ({
  sanitizeRegex: vi.fn(),
}));

vi.mock('../../utils/markdownSanitizer.js', () => ({
  sanitizeForObsidian: vi.fn((s: string) => s),
  sanitizeUrlForMarkdownTarget: vi.fn((s: string) => s),
  sanitizeForMarkdownLinkText: vi.fn((s: string) => s),
}));

vi.mock('../../utils/localeUtils.js', () => ({
  getUserLocale: vi.fn(() => 'en'),
}));

vi.mock('../../utils/urlUtils.js', () => ({
  sanitizeUrlForLogging: vi.fn((url: string) => url),
}));

vi.mock('../../utils/fetch.js', () => ({
    CONNECTION_TEST_CACHE_MODE: 'no-store',
  isPrivateIpAddress: vi.fn(() => false),
}));

vi.mock('../../utils/pendingStorage.js', () => ({
  addPendingPage: vi.fn(),
  // PBI 04: pendingSqliteQueue imports the pending-pages clamp constant, so
  // the mock must expose it (value pinned by pendingStorage.test.ts).
  PENDING_MAX_TTL_MS: 24 * 60 * 60 * 1000,
}));

vi.mock('../../utils/sensitiveDataMask.js', async () => {
  const actual = await vi.importActual('../../utils/sensitiveDataMask.js');
  return {
    ...actual,
    redactHeaderValue: vi.fn((v: string) => v),
  };
});

const mockPermissionManager = {
  isHostPermitted: vi.fn().mockResolvedValue(true),
  recordDeniedVisit: vi.fn().mockResolvedValue(undefined),
};
vi.mock('../../utils/permissionManager.js', () => ({
  getPermissionManager: vi.fn(() => mockPermissionManager),
}));

const mockTrustCheckResult = {
  canProceed: true,
  trustResult: { level: 'safe' },
};
vi.mock('../../utils/trustChecker.js', () => ({
  TrustChecker: vi.fn().mockImplementation(function () {
    return {
      checkDomain: vi.fn().mockResolvedValue(mockTrustCheckResult),
    };
  }),
}));

vi.mock('../privacyPipeline.js', () => ({
  PrivacyPipeline: vi.fn().mockImplementation(function () {
    return {
      process: vi.fn().mockResolvedValue({ summary: 'Test summary', maskedCount: 0 }),
    };
  }),
}));

vi.mock('../notificationHelper.js', () => ({
  NotificationHelper: {
    notifySuccess: vi.fn(),
    notifyError: vi.fn(),
    getIconUrl: vi.fn().mockReturnValue('mock-icon-url'),
    show: vi.fn(),
  },
}));

vi.mock('../obsidianClient.js', () => ({
  ObsidianClient: vi.fn(),
}));

vi.mock('../aiClient.js', () => ({
  AIClient: vi.fn(),
}));

vi.mock('../../utils/storageUrls.js', () => ({
  setUrlRecordType: vi.fn().mockResolvedValue(undefined),
  setUrlMaskedCount: vi.fn().mockResolvedValue(undefined),
  setUrlContent: vi.fn().mockResolvedValue(undefined),
  setUrlAiSummary: vi.fn().mockResolvedValue(undefined),
  setUrlTags: vi.fn().mockResolvedValue(undefined),
  setUrlSentTokens: vi.fn().mockResolvedValue(undefined),
  setUrlReceivedTokens: vi.fn().mockResolvedValue(undefined),
  setUrlOriginalTokens: vi.fn().mockResolvedValue(undefined),
  setUrlCleansedTokens: vi.fn().mockResolvedValue(undefined),
  setUrlPageBytes: vi.fn().mockResolvedValue(undefined),
  setUrlCandidateBytes: vi.fn().mockResolvedValue(undefined),
  setUrlOriginalBytes: vi.fn().mockResolvedValue(undefined),
  setUrlCleansedBytes: vi.fn().mockResolvedValue(undefined),
  setUrlAiSummaryOriginalBytes: vi.fn().mockResolvedValue(undefined),
  setUrlAiSummaryCleansedBytes: vi.fn().mockResolvedValue(undefined),
  setUrlAiSummaryCleansedElements: vi.fn().mockResolvedValue(undefined),
  setUrlAiSummaryCleansedReason: vi.fn().mockResolvedValue(undefined),
  setUrlAiProvider: vi.fn().mockResolvedValue(undefined),
  setUrlAiModel: vi.fn().mockResolvedValue(undefined),
}));

// ─── Imports (after mocks) ──────────────────────────────────────────────────
import { isValidFetchUrl, truncateContentSize } from '../recording/recordingValidator.js';
import { makeRecordingLogic, makeOrchestrator } from './helpers/makeRecordingLogic.js';
import { RecordingCache } from './helpers/recordingCache.js';
import { PrivacyPipeline } from '../privacyPipeline.js';
import * as storage from '../../utils/storage/types.js';
import * as storageSavedUrls from '../../utils/storage/savedUrlRepository.js';
import * as domainUtils from '../../utils/domainUtils.js';
import * as storageUrls from '../../utils/storageUrls.js';
import { ErrorCode } from '../../utils/logger/types.js';
import { addLog } from '../../utils/logger/core.js';
import { logError } from '../../utils/logger/api.js';
import { NotificationHelper } from '../notificationHelper.js';
import { addPendingPage } from '../../utils/pendingStorage.js';
import { getPermissionManager } from '../../utils/permissionManager.js';
import { isPrivateIpAddress } from '../../utils/fetch.js';

const MockedPrivacyPipeline = PrivacyPipeline as Mock;

// ─── Helpers ────────────────────────────────────────────────────────────────
function resetCacheState() {
  RecordingCache.resetCacheState();
}

function makeMockObsidian() {
  return { appendToDailyNote: vi.fn().mockResolvedValue(undefined) } as any;
}

function makeMockAiClient() {
  return {
    getSupportedModes: vi.fn().mockReturnValue(['local_only', 'full_pipeline']),
    generateSummary: vi.fn().mockResolvedValue({ summary: 'Cloud summary' }),
  } as any;
}

function makeLogic() {
  return makeRecordingLogic(makeMockObsidian(), makeMockAiClient());
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('isValidFetchUrl', () => {
  test('accepts https URLs', () => {
    expect(isValidFetchUrl('https://example.com/page')).toBe(true);
  });

  test('accepts http URLs', () => {
    expect(isValidFetchUrl('http://example.com/page')).toBe(true);
  });

  test('rejects ftp protocol', () => {
    expect(isValidFetchUrl('ftp://example.com/file')).toBe(false);
  });

  test('rejects file protocol', () => {
    expect(isValidFetchUrl('file:///etc/passwd')).toBe(false);
  });

  test('rejects data URLs', () => {
    expect(isValidFetchUrl('data:text/html,<h1>Hi</h1>')).toBe(false);
  });

  test('rejects javascript protocol', () => {
    expect(isValidFetchUrl('javascript:alert(1)')).toBe(false);
  });

  test('rejects localhost', () => {
    expect(isValidFetchUrl('http://localhost:3000')).toBe(false);
  });

  test('rejects localhost with different casing', () => {
    expect(isValidFetchUrl('http://LOCALHOST')).toBe(false);
  });

  test('rejects localhost with a DNS root trailing dot', () => {
    expect(isValidFetchUrl('http://localhost./')).toBe(false);
    expect(isValidFetchUrl('http://sub.localhost.:3000/page')).toBe(false);
  });

  test('accepts a public hostname that ends with a trailing dot', () => {
    expect(isValidFetchUrl('https://example.com./page')).toBe(true);
  });

  test('rejects private IP addresses', () => {
    // isPrivateIpAddress mock returns false by default, need to override
    (isPrivateIpAddress as Mock).mockReturnValueOnce(true);
    expect(isValidFetchUrl('http://192.168.1.1')).toBe(false);
  });

  test('rejects .local domains', () => {
    expect(isValidFetchUrl('http://myhost.local')).toBe(false);
  });

  test('rejects .internal domains', () => {
    expect(isValidFetchUrl('http://service.internal')).toBe(false);
  });

  test('rejects invalid URLs', () => {
    expect(isValidFetchUrl('not-a-url')).toBe(false);
  });

  test('rejects empty string', () => {
    expect(isValidFetchUrl('')).toBe(false);
  });
});

describe('truncateContentSize', () => {
  test('returns content as-is when under limit', () => {
    const content = 'short content';
    expect(truncateContentSize(content)).toBe(content);
  });

  test('truncates content exceeding MAX_RECORD_SIZE', () => {
    const content = 'a'.repeat(100 * 1024); // 100KB
    const result = truncateContentSize(content);
    expect(result.length).toBeLessThan(content.length);
    expect(new TextEncoder().encode(result).length).toBeLessThanOrEqual(64 * 1024);
  });

  test('returns empty string unchanged', () => {
    expect(truncateContentSize('')).toBe('');
  });

  test('returns falsy content unchanged', () => {
    // Note: truncateContentSize expects string input, falsy values should be handled at caller level
    expect(() => truncateContentSize('')).not.toThrow();
  });
});

/**
 * RecordingPipeline のテスト
 *
 * 修正された問題:
 *   RecordingPipeline に渡された aiClient が processPrivacyPipelineStep に
 *   伝達されず null のまま PrivacyPipeline に渡されていた。
 *   context.aiClient を通じて渡すよう修正済み。
 */

const mockSettings = {
  PRIVACY_MODE: 'full_pipeline',
  PII_SANITIZE_LOGS: true,
  TAG_SUMMARY_MODE: false,
  AUTO_SAVE_PRIVACY_BEHAVIOR: 'save',
} as unknown as import('../../utils/storage/types.js').Settings;

function makeAiClient() {
  return {
    getSupportedModes: vi.fn<() => string[]>().mockReturnValue(['full_pipeline']),
    generateSummary: vi.fn<() => Promise<any>>().mockResolvedValue({
      summary: 'AI summary',
    }),
  };
}

function makeObsidian() {
  return {
    appendToDailyNote: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
  };
}

function makeGetPrivacyInfo() {
  return vi.fn<() => Promise<any>>().mockResolvedValue({ isPrivate: false });
}

describe('RecordingPipeline', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // StorageKeys, MAX_URL_SET_SIZE, URL_WARNING_THRESHOLD はモックモジュール内で定義済み
    // @ts-expect-error - mock
    storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(new Map());
    // @ts-expect-error - mock
    storageSavedUrls.setSavedUrlsWithTimestamps.mockResolvedValue(undefined);

    // @ts-expect-error - mock
    domainUtils.isDomainAllowed.mockResolvedValue(true);
    // @ts-expect-error - mock
    domainUtils.extractDomain.mockReturnValue('example.com');

    (getPermissionManager as Mock).mockReturnValue({
      isHostPermitted: vi.fn<() => Promise<boolean>>().mockResolvedValue(true),
      recordDeniedVisit: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    });
  });

  describe('aiClient の伝達（回帰テスト: null問題）', () => {
    it('passes the constructor aiClient to the PrivacyPipeline constructor', async () => {
      const mockProcess = vi.fn<() => Promise<any>>().mockResolvedValue({
        summary: 'AI summary',
        maskedCount: 0,
      });
      MockedPrivacyPipeline.mockImplementation(function () {
        return { process: mockProcess };
      });

      const aiClient = makeAiClient();
      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        aiClient as any
      );

      await pipeline.record({
        title: 'Test',
        url: 'https://example.com',
        content: 'Some content',
      }, { settings: mockSettings });

      // PrivacyPipeline が aiClient を受け取っていること
      expect(PrivacyPipeline).toHaveBeenCalledWith(
        expect.any(Object),  // settings
        aiClient,
        expect.any(Object)   // sanitizers
      );
    });

    it('passes null to PrivacyPipeline when constructed without aiClient (null)', async () => {
      const mockProcess = vi.fn<() => Promise<any>>().mockResolvedValue({
        summary: 'Summary not available.',
        maskedCount: 0,
      });
      MockedPrivacyPipeline.mockImplementation(function () {
        return { process: mockProcess };
      });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any
        // aiClient を省略 → null がデフォルト
      );

      await pipeline.record({
        title: 'Test',
        url: 'https://example.com',
        content: 'Some content',
      }, { settings: mockSettings });

      expect(PrivacyPipeline).toHaveBeenCalledWith(
        expect.any(Object),
        null,
        expect.any(Object)
      );
    });
  });

  describe('previewOnly モード', () => {
    it('returns processedContent and maskedItems', async () => {
      const mockProcess = vi.fn<() => Promise<any>>().mockResolvedValue({
        success: true,
        preview: true,
        processedContent: 'Content with [MASKED:email]',
        maskedCount: 1,
        maskedItems: [{ type: 'email' }],
      });
      MockedPrivacyPipeline.mockImplementation(function () {
        return { process: mockProcess };
      });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        makeAiClient() as any
      );

      const result = await pipeline.record({
        title: 'Test',
        url: 'https://example.com',
        content: 'Content with user@example.com',
        previewOnly: true,
      }, { settings: mockSettings });

      expect(result.success).toBe(true);
      expect(result.preview).toBe(true);
      expect(result.processedContent).toBe('Content with [MASKED:email]');
      expect(result.maskedCount).toBe(1);
      expect(result.maskedItems).toEqual([{ type: 'email' }]);
    });

    it('does not save to Obsidian in previewOnly mode', async () => {
      const mockAppend = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
      const mockObsidian = makeObsidian();
      mockObsidian.appendToDailyNote = mockAppend;
      MockedPrivacyPipeline.mockImplementation(function () {
        return {
          process: vi.fn<() => Promise<any>>().mockResolvedValue({
            success: true,
            preview: true,
            processedContent: 'Processed',
            maskedCount: 0,
            maskedItems: [],
          }),
        };
      });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        mockObsidian as any,
        makeAiClient() as any
      );

      await pipeline.record({
        title: 'Test',
        url: 'https://example.com',
        content: 'Content',
        previewOnly: true,
      }, { settings: mockSettings });

      expect(mockAppend).not.toHaveBeenCalled();
    });
  });

  describe('通常記録フロー', () => {
    it('saves the AI summary to Obsidian', async () => {
      const mockAppend = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
      const mockObsidian = makeObsidian();
      mockObsidian.appendToDailyNote = mockAppend;
      MockedPrivacyPipeline.mockImplementation(function () {
        return {
          process: vi.fn<() => Promise<any>>().mockResolvedValue({
            summary: 'Generated AI summary',
            maskedCount: 0,
          }),
        };
      });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        mockObsidian as any,
        makeAiClient() as any
      );

      const result = await pipeline.record({
        title: 'Test Page',
        url: 'https://example.com',
        content: 'Page content',
      }, { settings: mockSettings });

      expect(result.success).toBe(true);
      expect(mockAppend).toHaveBeenCalled();
      const callArg: string = (mockAppend.mock.calls[0] as unknown as string[])?.[0] || '';
      expect(callArg).toContain('Generated AI summary');
    });

    it('returns a DOMAIN_BLOCKED error when the domain is blocked', async () => {
      // @ts-expect-error - mock
      domainUtils.isDomainAllowed.mockResolvedValue(false);

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        makeAiClient() as any
      );

      const result = await pipeline.record({
        title: 'Test',
        url: 'https://blocked.example.com',
        content: 'Content',
      }, { settings: mockSettings });

      expect(result.success).toBe(false);
      expect(result.error).toContain('DOMAIN_BLOCKED');
    });
  });

  describe('指数バックオフの上限（5000ms cap）', () => {
    beforeEach(() => {
      useTimerClock();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('keeps retry delayMs at or below 5000ms', async () => {
      // privacyPipeline ステップ（maxRetries=3）が RETRY 対象
      // retries=1: 2^1*1000=2000ms, retries=2: 2^2*1000=4000ms, retries=3: 2^3*1000=8000ms→cap→5000ms
      MockedPrivacyPipeline.mockImplementation(function () {
        return {
          process: vi.fn<() => Promise<any>>().mockRejectedValue(new Error('Transient error')),
        };
      });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        makeAiClient() as any
      );

      const executePromise = pipeline.record({
        title: 'Retry Test',
        url: 'https://example.com',
        content: 'Content',
      }, { settings: mockSettings });

      // 非同期タイマーを全て完走させる
      await vi.runAllTimersAsync();
      await executePromise;

      // addLog に渡された delayMs 引数をすべて検証
      const retryCalls = vi.mocked(addLog).mock.calls.filter(
        (call: unknown[]) => typeof call[1] === 'string' && (call[1] as string).includes('Retrying')
      );

      expect(retryCalls.length).toBeGreaterThan(0);
      for (const call of retryCalls) {
        const logData = call[2] as { delayMs: number };
        expect(logData.delayMs).toBeLessThanOrEqual(5000);
      }
    });

    it('caps the retries=3 backoff (8000ms) at 5000ms', () => {
      // 直接計算を検証: Math.min(Math.pow(2, 3) * 1000, 5000) = Math.min(8000, 5000) = 5000
      const retries = 3;
      const delayMs = Math.min(Math.pow(2, retries) * 1000, 5000);
      expect(delayMs).toBe(5000);
    });

    it('leaves retries=1,2 backoffs unchanged below the cap', () => {
      expect(Math.min(Math.pow(2, 1) * 1000, 5000)).toBe(2000);
      expect(Math.min(Math.pow(2, 2) * 1000, 5000)).toBe(4000);
    });
  });

  describe('buildErrorResult - ErrorCode.INTERNAL_ERROR', () => {
    it('passes ErrorCode.INTERNAL_ERROR to logError when a step throws', async () => {
      MockedPrivacyPipeline.mockImplementation(function () {
        return {
          process: vi.fn<() => Promise<any>>().mockRejectedValue(new Error('Unexpected failure')),
        };
      });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        makeAiClient() as any
      );

      const result = await pipeline.record({
        title: 'Test',
        url: 'https://example.com',
        content: 'Content',
      }, { settings: mockSettings });

      expect(result.success).toBe(false);
      expect(logError).toHaveBeenCalledWith(
        expect.stringContaining('Pipeline failed at step'),
        expect.any(Object),
        ErrorCode.INTERNAL_ERROR,
        'RecordingPipeline'
      );
    });

    it('includes success=false and an error message in error results', async () => {
      MockedPrivacyPipeline.mockImplementation(function () {
        return {
          process: vi.fn<() => Promise<any>>().mockRejectedValue(new Error('Step crashed')),
        };
      });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        makeAiClient() as any
      );

      const result = await pipeline.record({
        title: 'Crash Test',
        url: 'https://example.com',
        content: 'Content',
      }, { settings: mockSettings });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });
});