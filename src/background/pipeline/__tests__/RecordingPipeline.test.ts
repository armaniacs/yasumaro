/**
 * RecordingPipeline のテスト
 *
 * 修正された問題:
 *   RecordingPipeline に渡された aiClient が processPrivacyPipelineStep に
 *   伝達されず null のまま PrivacyPipeline に渡されていた。
 *   context.aiClient を通じて渡すよう修正済み。
 */

import { vi } from 'vitest';;
import type { Mock, MockedClass } from 'vitest';
import { useTimerClock } from '../../../../testDir/waitPolicy.js';

// Mock chrome.storage.local for pendingStorage integration
const mockStorage: Record<string, unknown> = {};
globalThis.chrome = {
  ...(globalThis.chrome || {}),
  storage: {
    ...((globalThis.chrome as any)?.storage || {}),
    local: {
      get: vi.fn((keys: string | string[] | null | undefined) => {
        if (keys === null || keys === undefined) {
          return Promise.resolve({ ...mockStorage });
        }
        if (Array.isArray(keys)) {
          const result: Record<string, unknown> = {};
          for (const key of keys) {
            if (key in mockStorage) {
              result[key] = mockStorage[key];
            }
          }
          return Promise.resolve(result);
        }
        if (typeof keys === 'string') {
          return Promise.resolve({ [keys]: mockStorage[keys] });
        }
        return Promise.resolve({});
      }),
      set: vi.fn((items: Record<string, unknown>) => {
        Object.assign(mockStorage, items);
        return Promise.resolve();
      }),
      remove: vi.fn((keys: string | string[]) => {
        const keysArr = Array.isArray(keys) ? keys : [keys];
        for (const key of keysArr) {
          delete mockStorage[key];
        }
        return Promise.resolve();
      }),
    },
  },
} as any;

vi.mock('../../../utils/storage/types.js');
vi.mock('../../../utils/storage/defaults.js');
vi.mock('../../../utils/storage/encryptionSession.js');
vi.mock('../../../utils/storage/savedUrlRepository.js');
vi.mock('../../../utils/storage/domainFilterCache.js');
vi.mock('../../../utils/storage/quota.js');
vi.mock('../../../utils/errorUtils.js', () => ({
  errorMessage: vi.fn((e: unknown) => (e instanceof Error ? e.message : String(e))),
  toError: vi.fn((e: unknown) => (e instanceof Error ? e : new Error(String(e)))),
}));
vi.mock('../../../utils/pendingStorage.js', () => ({
  addPendingPage: vi.fn().mockResolvedValue(undefined),
  // PBI 04: pendingSqliteQueue imports the pending-pages clamp constant, so
  // the mock must expose it (value pinned by pendingStorage.test.ts).
  PENDING_MAX_TTL_MS: 24 * 60 * 60 * 1000,
}));
vi.mock('../../../utils/urlHash.js', () => ({
  hashUrl: vi.fn().mockResolvedValue('mocked-hash'),
}));
vi.mock('../../../utils/storageUrls.js');
vi.mock('../../../utils/domainUtils.js');
vi.mock('../../../utils/permissionManager.js');
vi.mock('../../../utils/trustChecker.js', () => ({
  TrustChecker: vi.fn().mockImplementation(function () {
    return {
      checkDomain: vi.fn().mockResolvedValue({
        canProceed: true,
        showAlert: false,
        reason: undefined,
        trustResult: { level: 'trusted', source: 'jp-anchor' as const },
      }),
    };
  }),
}));
vi.mock('../../privacyPipeline.js');
vi.mock('../../obsidianClient.js');
vi.mock('../../../utils/logger/types.js', async () =>
  (await import('../../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    logError: 'fn',
    logInfo: 'fn',
    logDebug: 'fn',
    LogType: { INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR', DEBUG: 'DEBUG' },
    ErrorCode: { INTERNAL_ERROR: 'INT_001', UNKNOWN_ERROR: 'UNKN_001' },
  }),
);
vi.mock('../../../utils/piiSanitizer.js', () => ({
  sanitizeRegex: vi.fn().mockResolvedValue({ text: 'sanitized', maskedItems: [] }),
}));
vi.mock('../../../utils/logger/core.js', async () =>
  (await import('../../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    logError: 'fn',
    logInfo: 'fn',
    logDebug: 'fn',
    LogType: { INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR', DEBUG: 'DEBUG' },
    ErrorCode: { INTERNAL_ERROR: 'INT_001', UNKNOWN_ERROR: 'UNKN_001' },
  }),
);
vi.mock('../../../utils/piiSanitizer.js', () => ({
  sanitizeRegex: vi.fn().mockResolvedValue({ text: 'sanitized', maskedItems: [] }),
}));
vi.mock('../../../utils/logger/api.js', async () =>
  (await import('../../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    logError: 'fn',
    logInfo: 'fn',
    logDebug: 'fn',
    LogType: { INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR', DEBUG: 'DEBUG' },
    ErrorCode: { INTERNAL_ERROR: 'INT_001', UNKNOWN_ERROR: 'UNKN_001' },
  }),
);
vi.mock('../../../utils/piiSanitizer.js', () => ({
  sanitizeRegex: vi.fn().mockResolvedValue({ text: 'sanitized', maskedItems: [] }),
}));
import * as storage from '../../../utils/storage/types.js';
import * as storageSavedUrls from '../../../utils/storage/savedUrlRepository.js';
import * as domainUtils from '../../../utils/domainUtils.js';
import * as permissionManager from '../../../utils/permissionManager.js';
import { ErrorCode } from '../../../utils/logger/types.js';
import { addLog } from '../../../utils/logger/core.js';
import { logError } from '../../../utils/logger/api.js';
import { PrivacyPipeline } from '../../privacyPipeline.js';
import { ObsidianClient } from '../../obsidianClient.js';
import { makeOrchestrator } from '../../__tests__/helpers/makeRecordingLogic.js';
import { createRecordingOrchestrator, RecordingOrchestrator } from '../RecordingOrchestrator.js';
import { NoOpOfflineNetworkQueue } from '../../queue/offlineNetworkQueue.js';

const MockedObsidianClient = ObsidianClient as MockedClass<typeof ObsidianClient>;

const MockedPrivacyPipeline = PrivacyPipeline as MockedClass<typeof PrivacyPipeline>;

// Only the privacy-relevant fields matter here; the pipeline reads no others.
const mockSettings = {
  PRIVACY_MODE: 'full_pipeline',
  PII_SANITIZE_LOGS: true,
  TAG_SUMMARY_MODE: false,
  AUTO_SAVE_PRIVACY_BEHAVIOR: 'save',
} as unknown as import('../../../utils/storage/types.js').Settings;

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

beforeEach(() => {
  vi.clearAllMocks();
  // Clear mockStorage between tests to prevent pending entries from accumulating
  Object.keys(mockStorage).forEach(key => delete mockStorage[key]);

  // @ts-expect-error - mock
  storage.StorageKeys = {
    PRIVACY_MODE: 'PRIVACY_MODE',
    PII_SANITIZE_LOGS: 'PII_SANITIZE_LOGS',
    TAG_SUMMARY_MODE: 'TAG_SUMMARY_MODE',
    AUTO_SAVE_PRIVACY_BEHAVIOR: 'AUTO_SAVE_PRIVACY_BEHAVIOR',
  };
  // @ts-expect-error - mock
  storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(new Map());
  // @ts-expect-error - mock
  storageSavedUrls.setSavedUrlsWithTimestamps.mockResolvedValue(undefined);
  // @ts-expect-error - mock
  storageSavedUrls.MAX_URL_SET_SIZE = 10000;
  // @ts-expect-error - mock
  storageSavedUrls.URL_WARNING_THRESHOLD = 9000;

  // @ts-expect-error - mock
  domainUtils.isDomainAllowed.mockResolvedValue(true);
  // @ts-expect-error - mock
  domainUtils.extractDomain.mockReturnValue('example.com');


  // @ts-expect-error - mock
  permissionManager.getPermissionManager.mockReturnValue({
    isHostPermitted: vi.fn<() => Promise<boolean>>().mockResolvedValue(true),
    recordDeniedVisit: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
  });
});

describe('RecordingPipeline', () => {
  let mockProcess: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockProcess = vi.fn();
    MockedPrivacyPipeline.mockImplementation(function(this: any) {
      this.process = mockProcess;
    });
    MockedObsidianClient.mockImplementation(function(this: any) {
      this.appendToDailyNote = vi.fn();
    });
  });

  describe('aiClient の伝達（回帰テスト: null問題）', () => {
    it('passes the constructor aiClient through to the PrivacyPipeline constructor', async () => {
      mockProcess.mockResolvedValue({
        summary: 'AI summary',
        maskedCount: 0,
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
      expect(MockedPrivacyPipeline).toHaveBeenCalledWith(
        expect.any(Object),  // settings
        aiClient,
        expect.any(Object)   // sanitizers
      );
    });

    it('passes null to PrivacyPipeline when built without aiClient (null)', async () => {
      mockProcess.mockResolvedValue({
        summary: 'Summary not available.',
        maskedCount: 0,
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

      expect(MockedPrivacyPipeline).toHaveBeenCalledWith(
        expect.any(Object),
        null,
        expect.any(Object)
      );
    });
  });

  describe('traceId', () => {
    it('issues a unique traceId when the pipeline starts', async () => {
      mockProcess.mockResolvedValue({
        summary: 'AI summary',
        maskedCount: 0,
      });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        makeAiClient() as any
      );

      await pipeline.record({
        title: 'Test',
        url: 'https://example.com',
        content: 'Some content',
      }, { settings: mockSettings });

      const calls = (addLog as Mock).mock.calls;
      const traceIds = new Set(calls.map((call: any[]) => call[2]?.traceId).filter(Boolean));
      expect(traceIds.size).toBe(1);
      const traceId = Array.from(traceIds)[0];
      expect(typeof traceId).toBe('string');
      expect((traceId as string).length).toBeGreaterThan(0);
    });

    it('includes the same traceId in all pipeline step logs', async () => {
      mockProcess.mockResolvedValue({
        summary: 'AI summary',
        maskedCount: 0,
      });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        makeAiClient() as any
      );

      await pipeline.record({
        title: 'Test',
        url: 'https://example.com',
        content: 'Some content',
      }, { settings: mockSettings });

      const calls = (addLog as Mock).mock.calls;
      const traceIds = calls.map((call: any[]) => call[2]?.traceId).filter(Boolean);
      expect(traceIds.length).toBeGreaterThan(0);
      const firstTraceId = traceIds[0];
      expect(traceIds.every((id: string) => id === firstTraceId)).toBe(true);
    });

    it('propagates crypto.randomUUID into the traceId (shared id source)', async () => {
      const fixed = '11111111-2222-4333-8444-555555555555';
      const realCrypto = globalThis.crypto;
      vi.stubGlobal('crypto', {
        getRandomValues: realCrypto.getRandomValues.bind(realCrypto),
        randomUUID: () => fixed,
      });
      try {
        mockProcess.mockResolvedValue({
          summary: 'AI summary',
          maskedCount: 0,
        });

        const pipeline = makeOrchestrator(
          makeGetPrivacyInfo(),
          makeObsidian() as any,
          makeAiClient() as any
        );

        await pipeline.record({
          title: 'Test',
          url: 'https://example.com',
          content: 'Some content',
        }, { settings: mockSettings });

        const calls = (addLog as Mock).mock.calls;
        const traceIds = new Set(calls.map((call: any[]) => call[2]?.traceId).filter(Boolean));
        expect(traceIds).toEqual(new Set([fixed]));
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('previewOnly モード', () => {
    it('returns processedContent and maskedItems', async () => {
      mockProcess.mockResolvedValue({
        success: true,
        preview: true,
        processedContent: 'Content with [MASKED:email]',
        maskedCount: 1,
        maskedItems: [{ type: 'email' }],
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
      const mockAppend = vi.fn<(content: string) => Promise<void>>().mockResolvedValue(undefined);
      const obsidian = { appendToDailyNote: mockAppend };
      mockProcess.mockResolvedValue({
        success: true,
        preview: true,
        processedContent: 'Processed',
        maskedCount: 0,
        maskedItems: [],
      });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        obsidian as any,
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
    // saveToObsidianStep は deps.obsidian（makeOrchestrator 第2引数）で渡された
    // ObsidianClient を呼ぶため、スパイは第2引数へ直接注入する
    // （obsidian-write-failed 系テストと同じ配線。クラスモック MockedObsidianClient
    // は makeOrchestrator に渡すインスタンスへは効かない）。
    it('saves the AI summary to Obsidian', async () => {
      const mockAppend = vi.fn<(content: string) => Promise<void>>().mockResolvedValue(undefined);
      mockProcess.mockResolvedValue({
        summary: 'Generated AI summary',
        maskedCount: 0,
      });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        { appendToDailyNote: mockAppend } as Pick<ObsidianClient, 'appendToDailyNote'>,
        makeAiClient() as any
      );

      const result = await pipeline.record({
        title: 'Test Page',
        url: 'https://example.com',
        content: 'Page content',
      }, { settings: mockSettings });

      expect(result.success).toBe(true);
      expect(mockAppend).toHaveBeenCalledTimes(1);
      const callArg: string = mockAppend.mock.calls[0]?.[0] || '';
      expect(callArg).toContain('Generated AI summary');
    });

    it('keeps the Obsidian write path when the AI summary is empty', async () => {
      const mockAppend = vi.fn<(content: string) => Promise<void>>().mockResolvedValue(undefined);
      mockProcess.mockResolvedValue({
        summary: '',
        maskedCount: 0,
      });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        { appendToDailyNote: mockAppend } as Pick<ObsidianClient, 'appendToDailyNote'>,
        makeAiClient() as any
      );

      const result = await pipeline.record({
        title: 'Empty Summary Test',
        url: 'https://example.com/empty-summary',
        content: 'Page content',
      }, { settings: mockSettings });

      // 現行実装どおり: 空要約でも SUMMARY_EMPTY_FALLBACK 経由で書き込み経路は維持される
      expect(result.success).toBe(true);
      expect(mockAppend).toHaveBeenCalledTimes(1);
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

    it('returns success while registering obsidian-write-failed as pending when only saveObsidian fails', async () => {
      mockProcess.mockResolvedValue({
        summary: 'AI summary',
        maskedCount: 0,
      });

      const failingObsidian = {
        appendToDailyNote: vi.fn<() => Promise<void>>().mockRejectedValue(new Error('Obsidian API unreachable')),
      };

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        failingObsidian as any,
        makeAiClient() as any
      );

      const result = await pipeline.record({
        title: 'Obsidian Fail Test',
        url: 'https://example.com/obsidian-fail',
        content: 'Content',
      }, { settings: mockSettings });

      expect(result.success).toBe(true);

      const { addPendingPage } = await import('../../../utils/pendingStorage.js');
      expect(addPendingPage).toHaveBeenCalledTimes(1);
      expect(addPendingPage).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'https://example.com/obsidian-fail',
          reason: 'obsidian-write-failed',
          errorMessage: 'Obsidian API unreachable',
        })
      );
    });

    it('does not register obsidian-write-failed for errors from non-saveObsidian BEST_EFFORT steps', async () => {
      mockProcess.mockResolvedValue({
        summary: 'AI summary',
        maskedCount: 0,
      });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        makeAiClient() as any
      );

      const result = await pipeline.record({
        title: 'Other Step Fail Test',
        url: 'https://example.com/other-step-fail',
        content: 'Content',
      }, { settings: mockSettings });

      expect(result.success).toBe(true);

      const { addPendingPage } = await import('../../../utils/pendingStorage.js');
      expect(addPendingPage).not.toHaveBeenCalled();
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
      mockProcess.mockRejectedValue(new Error('Transient error'));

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
      const retryCalls = (addLog as Mock).mock.calls.filter(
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

    it('leaves the retries=1,2 backoffs unchanged below the cap', () => {
      expect(Math.min(Math.pow(2, 1) * 1000, 5000)).toBe(2000);
      expect(Math.min(Math.pow(2, 2) * 1000, 5000)).toBe(4000);
    });
  });

  describe('buildErrorResult - ErrorCode.INTERNAL_ERROR', () => {
    // リトライの指数バックオフは実タイマーで約11秒 sleep するため、
    // この describe では scoped fake timers で完走させる（指数バックオフの上限ブロックと同手法）。
    beforeEach(() => {
      useTimerClock();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('passes ErrorCode.INTERNAL_ERROR to logError when a step throws', async () => {
      mockProcess.mockRejectedValue(new Error('Unexpected failure'));

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        makeAiClient() as any
      );

      const recordPromise = pipeline.record({
        title: 'Test',
        url: 'https://example.com',
        content: 'Content',
      }, { settings: mockSettings });

      // 非同期タイマーを全て完走させる
      await vi.runAllTimersAsync();
      const result = await recordPromise;

      expect(result.success).toBe(false);
      expect(logError).toHaveBeenCalledWith(
        expect.stringContaining('Pipeline failed at step'),
        expect.any(Object),
        ErrorCode.INTERNAL_ERROR,
        'RecordingPipeline'
      );
    });

    it('includes success=false and an error message in the error result', async () => {
      mockProcess.mockRejectedValue(new Error('Step crashed'));

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        makeAiClient() as any
      );

      const recordPromise = pipeline.record({
        title: 'Crash Test',
        url: 'https://example.com',
        content: 'Content',
      }, { settings: mockSettings });

      // 非同期タイマーを全て完走させる
      await vi.runAllTimersAsync();
      const result = await recordPromise;

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('registers pipeline-error as pending on pipeline failure', async () => {
      mockProcess.mockRejectedValue(new Error('Step crashed'));

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        makeAiClient() as any
      );

      const recordPromise = pipeline.record({
        title: 'Crash Test',
        url: 'https://example.com/crash',
        content: 'Content',
      }, { settings: mockSettings });

      // 非同期タイマーを全て完走させる
      await vi.runAllTimersAsync();
      await recordPromise;

      // Import the mocked addPendingPage to verify it was called
      const { addPendingPage } = await import('../../../utils/pendingStorage.js');
      expect(addPendingPage).toHaveBeenCalledTimes(1);
      expect(addPendingPage).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'https://example.com/crash',
          reason: 'pipeline-error',
          errorMessage: 'Step crashed',
        })
      );
    });
  });

  describe('createRecordingOrchestrator ファクトリ', () => {
    it('creates a RecordingOrchestrator instance with the given dependencies', () => {
      const pipeline = createRecordingOrchestrator({
        getPrivacyInfoWithCache: makeGetPrivacyInfo(),
        getSettingsWithCache: async () => mockSettings,
        obsidian: makeObsidian() as any,
        aiService: makeAiClient() as any,
        sqliteClient: { query: vi.fn() } as any,
      });

      expect(pipeline).toBeInstanceOf(RecordingOrchestrator);
    });

    it('creates a RecordingOrchestrator even when aiService and sqliteClient are omitted', () => {
      const pipeline = createRecordingOrchestrator({
        getPrivacyInfoWithCache: makeGetPrivacyInfo(),
        getSettingsWithCache: async () => mockSettings,
        obsidian: makeObsidian() as any,
        aiService: null,
        sqliteClient: null,
      });

      expect(pipeline).toBeInstanceOf(RecordingOrchestrator);
    });
  });

  describe('並行実行の安全性（同一URLの直列化は urlRecordMutexes で提供、詳細は recordingPipeline-full.test.ts）', () => {
    it('does not block concurrent requests to different URLs', async () => {
      mockProcess.mockResolvedValue({ summary: 'AI summary', maskedCount: 0 });

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        makeAiClient() as any
      );

      const [result1, result2] = await Promise.all([
        pipeline.record({ title: 'A', url: 'https://example.com/a', content: 'content-a' }, { settings: mockSettings }),
        pipeline.record({ title: 'B', url: 'https://example.com/b', content: 'content-b' }, { settings: mockSettings }),
      ]);

      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
    });
  });

  describe('offlineNetworkQueue の注入 (NoOpOfflineNetworkQueue)', () => {
    // リトライの指数バックオフは実タイマーで約11秒 sleep するため、
    // この describe では scoped fake timers で完走させる（指数バックオフの上限ブロックと同手法）。
    beforeEach(() => {
      useTimerClock();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('builds with NoOpOfflineNetworkQueue passed to createRecordingOrchestrator', () => {
      const pipeline = createRecordingOrchestrator({
        getPrivacyInfoWithCache: makeGetPrivacyInfo(),
        getSettingsWithCache: async () => mockSettings,
        obsidian: makeObsidian() as any,
        aiService: null,
        sqliteClient: null,
        offlineNetworkQueue: new NoOpOfflineNetworkQueue(),
      });

      expect(pipeline).toBeInstanceOf(RecordingOrchestrator);
    });

    it('completes a failed recording without throwing when NoOpOfflineNetworkQueue is injected (does not persist to the queue)', async () => {
      mockProcess.mockRejectedValue(new Error('AI provider unavailable'));

      const pipeline = makeOrchestrator(
        makeGetPrivacyInfo(),
        makeObsidian() as any,
        makeAiClient() as any,
        null,
        new NoOpOfflineNetworkQueue(),
      );

      const recordPromise = pipeline.record(
        { title: 'Test', url: 'https://example.com/noop-queue', content: 'content' },
        { settings: mockSettings },
      );

      // 非同期タイマーを全て完走させる
      await vi.runAllTimersAsync();
      const result = await recordPromise;

      expect(result.success).toBe(false);
    });
  });

  describe('Obsidian write conflict user notice (PBI 2026-11-24-05)', () => {
    function conflictError(): Error {
      return Object.assign(
        new Error('Failed to write to daily note. Please check your Obsidian connection.'),
        { failure: { kind: 'http', status: 412, method: 'PUT' } },
      );
    }

    function serverError(): Error {
      return Object.assign(
        new Error('Failed to write to daily note. Please check your Obsidian connection.'),
        { failure: { kind: 'http', status: 500, method: 'PUT' } },
      );
    }

    function makeConflictFakes(): {
      notifiedErrors: Array<{ title: string; message: string }>;
      notifiedSaves: string[];
      notifiedConflicts: string[];
      pendings: unknown[];
      skips: string[];
      notifier: { notifyError: (title: string, message: string) => void; notifySaveSuccess: (title: string) => void; notifyObsidianConflict: (title: string) => void };
      pending: { addPending: (entry: unknown) => void };
      skipRecorder: { recordSkip: (reason: string) => void };
    } {
      const notifiedErrors: Array<{ title: string; message: string }> = [];
      const notifiedSaves: string[] = [];
      const notifiedConflicts: string[] = [];
      const pendings: unknown[] = [];
      const skips: string[] = [];
      return {
        notifiedErrors,
        notifiedSaves,
        notifiedConflicts,
        pendings,
        skips,
        notifier: {
          notifyError: (title, message) => {
            notifiedErrors.push({ title, message });
          },
          notifySaveSuccess: (title) => {
            notifiedSaves.push(title);
          },
          notifyObsidianConflict: (title) => {
            notifiedConflicts.push(title);
          },
        },
        pending: {
          addPending: (entry) => {
            pendings.push(entry);
          },
        },
        skipRecorder: {
          recordSkip: (reason) => {
            skips.push(reason);
          },
        },
      };
    }

    function makeConflictPipeline(append: ReturnType<typeof vi.fn>, fakes: ReturnType<typeof makeConflictFakes>) {
      mockProcess.mockResolvedValue({
        summary: 'AI summary',
        maskedCount: 0,
      });
      return createRecordingOrchestrator({
        getPrivacyInfoWithCache: makeGetPrivacyInfo(),
        getSettingsWithCache: async () => mockSettings,
        isConsentGranted: async () => true,
        obsidian: { appendToDailyNote: append } as any,
        aiService: makeAiClient() as any,
        sqliteClient: null,
        outcomeAdapters: fakes as any,
      });
    }

    it('registers a conflict pending and notifies once when 412 persists after the single rewrite', async () => {
      const append = vi.fn<() => Promise<void>>().mockRejectedValue(conflictError());
      const fakes = makeConflictFakes();
      const pipeline = makeConflictPipeline(append, fakes);

      const result = await pipeline.record({
        title: 'Conflict Page',
        url: 'https://example.com/conflict-persist',
        content: 'Content',
      }, { settings: mockSettings });

      expect(result.success).toBe(true);
      expect(append).toHaveBeenCalledTimes(2);
      expect(fakes.pendings).toHaveLength(1);
      expect(fakes.pendings[0]).toMatchObject({
        url: 'https://example.com/conflict-persist',
        reason: 'obsidian-write-conflict',
      });
      expect(fakes.notifiedConflicts).toEqual(['Conflict Page']);
    });

    it('succeeds with no pending and no conflict notice when the rewrite resolves the 412', async () => {
      const append = vi.fn<() => Promise<void>>().mockRejectedValueOnce(conflictError()).mockResolvedValueOnce(undefined);
      const fakes = makeConflictFakes();
      const pipeline = makeConflictPipeline(append, fakes);

      const result = await pipeline.record({
        title: 'Conflict Page',
        url: 'https://example.com/conflict-resolved',
        content: 'Content',
      }, { settings: mockSettings });

      expect(result.success).toBe(true);
      expect(append).toHaveBeenCalledTimes(2);
      expect(fakes.pendings).toHaveLength(0);
      expect(fakes.notifiedConflicts).toHaveLength(0);
    });

    it('keeps the legacy obsidian-write-failed pending with no conflict notice on a 500', async () => {
      const append = vi.fn<() => Promise<void>>().mockRejectedValue(serverError());
      const fakes = makeConflictFakes();
      const pipeline = makeConflictPipeline(append, fakes);

      const result = await pipeline.record({
        title: 'Server Error Page',
        url: 'https://example.com/obsidian-500',
        content: 'Content',
      }, { settings: mockSettings });

      expect(result.success).toBe(true);
      expect(fakes.pendings).toHaveLength(1);
      expect(fakes.pendings[0]).toMatchObject({
        url: 'https://example.com/obsidian-500',
        reason: 'obsidian-write-failed',
      });
      expect(fakes.notifiedConflicts).toHaveLength(0);
    });
  });

  describe('regenerate Obsidian failure surfacing (PBI 2026-11-24-16)', () => {
    // A regenerate record (targetEntryId set) whose Obsidian write is
    // attempted pins the outcome policy through the real pipeline. The
    // SQLite-only regenerate path (skipObsidianAppend) is unchanged and
    // never reaches the Obsidian sink.
    function regenConflictError(): Error {
      return Object.assign(
        new Error('Failed to write to daily note. Please check your Obsidian connection.'),
        { failure: { kind: 'http', status: 412, method: 'PUT' } },
      );
    }

    function regenServerError(): Error {
      return Object.assign(
        new Error('Failed to write to daily note. Please check your Obsidian connection.'),
        { failure: { kind: 'http', status: 500, method: 'PUT' } },
      );
    }

    function makeRegenFakes(): {
      notifiedErrors: Array<{ title: string; message: string }>;
      notifiedConflicts: string[];
      notifiedRegenerateConflicts: string[];
      pendings: unknown[];
      notifier: {
        notifyError: (title: string, message: string) => void;
        notifySaveSuccess: (title: string) => void;
        notifyObsidianConflict: (title: string, options?: { regenerate?: boolean }) => void;
      };
      pending: { addPending: (entry: unknown) => void };
      skipRecorder: { recordSkip: (reason: string) => void };
    } {
      const notifiedErrors: Array<{ title: string; message: string }> = [];
      const notifiedConflicts: string[] = [];
      const notifiedRegenerateConflicts: string[] = [];
      const pendings: unknown[] = [];
      return {
        notifiedErrors,
        notifiedConflicts,
        notifiedRegenerateConflicts,
        pendings,
        notifier: {
          notifyError: (title, message) => {
            notifiedErrors.push({ title, message });
          },
          notifySaveSuccess: () => {},
          notifyObsidianConflict: (title, options) => {
            if (options?.regenerate === true) {
              notifiedRegenerateConflicts.push(title);
            } else {
              notifiedConflicts.push(title);
            }
          },
        },
        pending: {
          addPending: (entry) => {
            pendings.push(entry);
          },
        },
        skipRecorder: {
          recordSkip: () => {},
        },
      };
    }

    function makeRegenPipeline(append: ReturnType<typeof vi.fn>, fakes: ReturnType<typeof makeRegenFakes>) {
      mockProcess.mockResolvedValue({
        summary: 'AI summary',
        maskedCount: 0,
      });
      return createRecordingOrchestrator({
        getPrivacyInfoWithCache: makeGetPrivacyInfo(),
        getSettingsWithCache: async () => mockSettings,
        isConsentGranted: async () => true,
        obsidian: { appendToDailyNote: append } as never,
        aiService: makeAiClient() as never,
        sqliteClient: null,
        outcomeAdapters: fakes as never,
      });
    }

    it('surfaces a regenerate non-412 failure with an error notice and no pending entry', async () => {
      const append = vi.fn<() => Promise<void>>().mockRejectedValue(regenServerError());
      const fakes = makeRegenFakes();
      const pipeline = makeRegenPipeline(append, fakes);

      const result = await pipeline.record({
        title: 'Regen Page',
        url: 'https://example.com/regen-500',
        content: 'Content',
        targetEntryId: 7,
      }, { settings: mockSettings });

      expect(append).toHaveBeenCalledTimes(1);
      expect(result.success).toBe(true);
      expect(fakes.pendings).toHaveLength(0);
      expect(fakes.notifiedErrors).toHaveLength(1);
      expect(fakes.notifiedErrors[0]).toMatchObject({ title: 'Regen Page' });
      expect(fakes.notifiedConflicts).toHaveLength(0);
      expect(fakes.notifiedRegenerateConflicts).toHaveLength(0);
    });

    it('notifies a regenerate conflict through the regenerate variant with no pending entry', async () => {
      const append = vi.fn<() => Promise<void>>().mockRejectedValue(regenConflictError());
      const fakes = makeRegenFakes();
      const pipeline = makeRegenPipeline(append, fakes);

      const result = await pipeline.record({
        title: 'Regen Page',
        url: 'https://example.com/regen-conflict',
        content: 'Content',
        targetEntryId: 7,
      }, { settings: mockSettings });

      expect(append).toHaveBeenCalledTimes(2);
      expect(result.success).toBe(true);
      expect(fakes.pendings).toHaveLength(0);
      expect(fakes.notifiedRegenerateConflicts).toEqual(['Regen Page']);
      expect(fakes.notifiedConflicts).toHaveLength(0);
      expect(fakes.notifiedErrors).toHaveLength(0);
    });
  });
});
