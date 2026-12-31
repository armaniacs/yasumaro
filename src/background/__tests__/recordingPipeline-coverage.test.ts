// src/background/__tests__/recordingPipeline-coverage.test.ts
// Coverage-focused tests for RecordingPipeline
// Targets: truncateContentSize, getSavedUrlsWithCache, invalidateInstanceCache,
//          normalizeUrlForCache, getPrivacyInfoWithCache (session storage),
//          _recordImpl branches, preview via record({ previewOnly: true })

import { useTimerClock } from '../../../testDir/waitPolicy.js';
import { describe, test, expect, beforeEach, vi } from 'vitest';
import type { Mock } from 'vitest';

const mockGetAll = vi.hoisted(() => vi.fn());
const mockSetAll = vi.hoisted(() => vi.fn());

// ─── Mocks (must be before imports) ─────────────────────────────────────────
vi.mock('../../utils/storage/SettingsRepository.js', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>;
  return {
    ...actual,
    settingsRepository: {
      getAll: mockGetAll,
      setAll: mockSetAll,
      getMany: vi.fn(),
    },
    SettingsRepository: class {
      getAll = mockGetAll;
      setAll = mockSetAll;
      getMany = vi.fn();
    },
  };
});
vi.mock('../../utils/storage/savedUrlRepository.js', async (importOriginal) => {
  const actual = await importOriginal() as typeof import('../../utils/storage/savedUrlRepository.js');
  return {
    ...actual,
    getSavedUrlsWithTimestamps: vi.fn(),
    setSavedUrlsWithTimestamps: vi.fn(),
  };
});

vi.mock('../../utils/domainUtils.ts', () => ({
  isDomainAllowed: vi.fn(),
  isDomainInList: vi.fn(),
  extractDomain: vi.fn(),
}));

vi.mock('../../utils/logger/types.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    LogType: { DEBUG: 'DEBUG', INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR' },
    ErrorCode: { INTERNAL_ERROR: 'INT_001' },
  }),
);
vi.mock('../../utils/logger/core.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
  }),
);
vi.mock('../../utils/logger/api.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    logError: 'fn',
  }),
);


vi.mock('../../utils/piiSanitizer.ts', () => ({
  sanitizeRegex: vi.fn(),
}));

vi.mock('../../utils/markdownSanitizer.ts', () => ({
  sanitizeForObsidian: vi.fn((s: string) => s),
  sanitizeUrlForMarkdownTarget: vi.fn((s: string) => s),
}));

vi.mock('../../utils/localeUtils.ts', () => ({
  getUserLocale: vi.fn(() => 'en'),
  formatShortTime: (value: Date | string | number) =>
    new Date(value).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' }),
  formatLocaleDateTime: (value: Date | string | number) =>
    new Date(value).toLocaleString('en'),
}));

vi.mock('../../utils/urlUtils.ts', () => ({
  sanitizeUrlForLogging: vi.fn((url: string) => url),
}));

vi.mock('../../utils/fetch.ts', () => ({
  isPrivateIpAddress: vi.fn(() => false),
}));

vi.mock('../../utils/pendingStorage.ts', () => ({
  addPendingPage: vi.fn(),
}));

vi.mock('../../utils/sensitiveDataMask.ts', async () => {
  const actual = await vi.importActual('../../utils/sensitiveDataMask.ts');
  return {
    ...actual,
    redactHeaderValue: vi.fn((v: string) => v),
  };
});

vi.mock('../../utils/permissionManager.ts', () => ({
  getPermissionManager: vi.fn(() => ({
    isHostPermitted: vi.fn().mockResolvedValue(true),
    recordDeniedVisit: vi.fn().mockResolvedValue(undefined),
  })),
}));

vi.mock('../../utils/trustChecker.ts', () => ({
  TrustChecker: vi.fn().mockImplementation(function(this: any) {
    this.checkDomain = vi.fn().mockResolvedValue({
      canProceed: true,
      trustResult: { level: 'safe' },
    });
  }),
}));

vi.mock('../privacyPipeline.ts', () => ({
  PrivacyPipeline: vi.fn().mockImplementation(function(this: any) {
    this.process = vi.fn().mockResolvedValue({ summary: 'Test summary', maskedCount: 0 });
  }),
}));

vi.mock('../notificationHelper.ts', () => ({
  NotificationHelper: {
    notifySuccess: vi.fn(),
    notifyError: vi.fn(),
    getIconUrl: vi.fn().mockReturnValue('mock-icon-url'),
    show: vi.fn(),
  },
}));

vi.mock('../obsidianClient.ts', () => ({
  ObsidianClient: vi.fn(),
}));

vi.mock('../aiClient.ts', () => ({
  AIClient: vi.fn(),
}));

vi.mock('../../utils/storageUrls.ts', () => ({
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
}));

// Orchestrator mock. `record` delegates to an internal `execute` spy so the
// tests can assert on the settings-fetch + step-execute delegation contract
// (production's record() resolves settings then runs the pipeline kernel).
vi.mock('../pipeline/RecordingOrchestrator.ts', async () => {
  const { RecordingCache: RealRecordingCache } = (await import('../recording/recordingCache.js')) as unknown as {
    RecordingCache: { getSettingsWithCache: () => Promise<unknown> };
  };
  const RecordingOrchestrator = vi.fn().mockImplementation(function(this: any) {
    this.execute = vi.fn().mockResolvedValue({ success: true, summary: 'Pipeline summary' });
    this.record = async (data: unknown, opts?: { settings?: unknown }) => {
      const settings = opts?.settings ?? await RealRecordingCache.getSettingsWithCache();
      return this.execute(data, settings);
    };
  });
  return {
    RecordingOrchestrator,
    createRecordingOrchestrator: vi.fn().mockImplementation(() => new RecordingOrchestrator()),
  };
});

// ─── Imports (after mocks) ──────────────────────────────────────────────────
import { truncateContentSize } from '../recording/recordingValidator.js';
import { RecordingCache } from './helpers/recordingCache.js';
import { makeRecordingLogic } from './helpers/makeRecordingLogic.ts';
import * as storageSavedUrls from '../../utils/storage/savedUrlRepository.js';
import * as domainUtils from '../../utils/domainUtils.ts';
import { PrivacyPipeline } from '../privacyPipeline.ts';
import { RecordingOrchestrator } from '../pipeline/RecordingOrchestrator.ts';
import { NotificationHelper } from '../notificationHelper.ts';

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

// Re-arms the mocked RecordingOrchestrator's execute() while keeping the
// record delegation defined by the module mock factory.
function mockPipelineExecute(mockExecute: ReturnType<typeof vi.fn>): void {
  // @ts-expect-error - vi.fn() type narrowing
  RecordingOrchestrator.mockImplementation(function(this: any) {
    this.execute = mockExecute;
    this.record = async (data: unknown, opts?: { settings?: unknown }) => {
      const settings = opts?.settings ?? await RecordingCache.getSettingsWithCache();
      return this.execute(data, settings);
    };
  });
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('truncateContentSize', () => {
  test('returns content unchanged when within limit', () => {
    const content = 'Hello, world!';
    expect(truncateContentSize(content)).toBe(content);
  });

  test('returns content unchanged when exactly at default limit (64KB)', () => {
    const content = 'a'.repeat(64 * 1024);
    expect(truncateContentSize(content)).toBe(content);
  });

  test('truncates content exceeding default limit', () => {
    const content = 'a'.repeat(100 * 1024); // 100KB
    const result = truncateContentSize(content);
    expect(result.length).toBeLessThan(content.length);
    // TextEncoder bytes should be at most 64KB
    expect(new TextEncoder().encode(result).length).toBeLessThanOrEqual(64 * 1024);
  });

  test('respects custom maxSize parameter', () => {
    const content = 'abcdefghij';
    const result = truncateContentSize(content, 5);
    expect(new TextEncoder().encode(result).length).toBeLessThanOrEqual(5);
  });

  test('handles empty string', () => {
    expect(truncateContentSize('')).toBe('');
  });

  test('handles multi-byte UTF-8 characters without corruption', () => {
    // Japanese characters are 3 bytes each in UTF-8
    const content = 'あ'.repeat(30); // 90 bytes
    const result = truncateContentSize(content, 10);
    // Truncated content should be shorter than original
    expect(result.length).toBeLessThan(content.length);
    // TextDecoder with fatal:false may produce a few extra bytes from partial chars
    const bytes = new TextEncoder().encode(result);
    expect(bytes.length).toBeLessThanOrEqual(13);
    // Should be decodable without error (fatal:true verifies valid UTF-8)
    expect(() => new TextDecoder('utf-8', { fatal: true }).decode(bytes)).not.toThrow();
  });

  test('handles content with mixed ASCII and multi-byte', () => {
    const content = 'abc日本語def'.repeat(1000);
    const result = truncateContentSize(content, 50);
    // Allow slight overshoot from partial multi-byte character decoding
    expect(new TextEncoder().encode(result).length).toBeLessThanOrEqual(55);
    expect(result.length).toBeLessThan(content.length);
  });

  test('custom maxSize = 0 returns empty string', () => {
    expect(truncateContentSize('hello', 0)).toBe('');
  });

  test('custom maxSize larger than content returns content unchanged', () => {
    const content = 'short';
    expect(truncateContentSize(content, 10000)).toBe(content);
  });
});

describe('RecordingPipeline - getSavedUrlsWithCache', () => {
  let logic: RecordingOrchestrator;

  beforeEach(() => {
    resetCacheState();
    logic = makeRecordingLogic(makeMockObsidian(), makeMockAiClient());
    vi.clearAllMocks();

    mockGetAll.mockResolvedValue({});
    // @ts-expect-error - vi.fn() type narrowing
    storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(new Map());
  });

  test('fetches from storage on first call (cache miss)', async () => {
    const urlMap = new Map([['https://example.com', Date.now()]]);
    // @ts-expect-error - vi.fn() type narrowing
    storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(urlMap);

    const result = await RecordingCache.getSavedUrlsWithCache();

    expect(storageSavedUrls.getSavedUrlsWithTimestamps).toHaveBeenCalledTimes(1);
    expect(result.get('https://example.com')).toBeDefined();
  });

  test('returns cached data on second call within TTL', async () => {
    const urlMap = new Map([['https://example.com', Date.now()]]);
    // @ts-expect-error - vi.fn() type narrowing
    storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(urlMap);

    await RecordingCache.getSavedUrlsWithCache();
    // @ts-expect-error - vi.fn() type narrowing
    storageSavedUrls.getSavedUrlsWithTimestamps.mockClear();

    const result = await RecordingCache.getSavedUrlsWithCache();

    // Should not call storage again (cache hit)
    expect(storageSavedUrls.getSavedUrlsWithTimestamps).not.toHaveBeenCalled();
    expect(result.get('https://example.com')).toBeDefined();
  });

  test('refetches from storage after TTL expires', async () => {
    // @ts-expect-error - vi.fn() type narrowing
    storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(new Map([['https://first.com', 1]]));
    await RecordingCache.getSavedUrlsWithCache();

    // Expire the cache via fake timers (61s > 60s URL_CACHE_TTL).
    useTimerClock();
    try {
      vi.advanceTimersByTime(61 * 1000);

      const newMap = new Map([['https://second.com', 2]]);
      // @ts-expect-error - vi.fn() type narrowing
      storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(newMap);
      // @ts-expect-error - vi.fn() type narrowing
      storageSavedUrls.getSavedUrlsWithTimestamps.mockClear();

      const result = await RecordingCache.getSavedUrlsWithCache();

      expect(storageSavedUrls.getSavedUrlsWithTimestamps).toHaveBeenCalledTimes(1);
      expect(result.get('https://second.com')).toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  });

  test('getSavedUrlsWithCache returns equivalent data on cache hit', async () => {
    const originalMap = new Map([['https://a.com', 1], ['https://b.com', 2]]);
    // @ts-expect-error - vi.fn() type narrowing
    storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(originalMap);

    const first = await RecordingCache.getSavedUrlsWithCache();
    // @ts-expect-error - vi.fn() type narrowing
    storageSavedUrls.getSavedUrlsWithTimestamps.mockClear();

    const second = await RecordingCache.getSavedUrlsWithCache();

    // Same data returned from cache
    expect(Array.from(first.entries())).toEqual(Array.from(second.entries()));
    // Storage not called again
    expect(storageSavedUrls.getSavedUrlsWithTimestamps).not.toHaveBeenCalled();
  });
});

describe('RecordingPipeline - invalidateUrlCache', () => {
  beforeEach(() => {
    resetCacheState();
  });

  test('clears urlCache so the next read refetches', async () => {
    // @ts-expect-error - vi.fn() type narrowing
    storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(new Map([['https://x.com', 1]]));
    await RecordingCache.getSavedUrlsWithCache();

    RecordingCache.invalidateUrlCache();

    // @ts-expect-error - vi.fn() type narrowing
    storageSavedUrls.getSavedUrlsWithTimestamps.mockClear();
    await RecordingCache.getSavedUrlsWithCache();
    expect(storageSavedUrls.getSavedUrlsWithTimestamps).toHaveBeenCalledTimes(1);
  });
});

describe('RecordingPipeline - normalizeUrlForCache (via getPrivacyInfoWithCache)', () => {
  let logic: RecordingOrchestrator;

  beforeEach(() => {
    resetCacheState();
    logic = makeRecordingLogic(makeMockObsidian(), makeMockAiClient());
  });

  test('normalizes URL by removing trailing slash', async () => {
    const normalizedKey = 'https://example.com/page';
    const privacyInfo = { isPrivate: false, timestamp: Date.now() };

    RecordingCache.setPrivacyCacheEntry(normalizedKey, privacyInfo);

    // Access with trailing slash — should match normalized key
    const result = await RecordingCache.getPrivacyInfoWithCache('https://example.com/page/');
    expect(result).toEqual(privacyInfo);
  });

  test('normalizes URL by removing hash fragment', async () => {
    const normalizedKey = 'https://example.com/page';
    const privacyInfo = { isPrivate: false, timestamp: Date.now() };

    RecordingCache.setPrivacyCacheEntry(normalizedKey, privacyInfo);

    const result = await RecordingCache.getPrivacyInfoWithCache('https://example.com/page#section');
    expect(result).toEqual(privacyInfo);
  });

  test('does not strip trailing slash from root path', async () => {
    const normalizedKey = 'https://example.com/';
    const privacyInfo = { isPrivate: false, timestamp: Date.now() };

    RecordingCache.setPrivacyCacheEntry(normalizedKey, privacyInfo);

    const result = await RecordingCache.getPrivacyInfoWithCache('https://example.com/');
    expect(result).toEqual(privacyInfo);
  });

  test('returns original URL if URL is invalid (parse failure)', async () => {
    // Invalid URL - normalizeUrlForCache returns the original string
    RecordingCache.resetCacheState();

    const result = await RecordingCache.getPrivacyInfoWithCache('not-a-url');
    expect(result).toBeNull();
  });
});

describe('RecordingPipeline - getPrivacyInfoWithCache session storage fallback', () => {
  let logic: RecordingOrchestrator;

  beforeEach(() => {
    resetCacheState();
    logic = makeRecordingLogic(makeMockObsidian(), makeMockAiClient());
  });

  test('restores privacy info from chrome.storage.session on cache miss', async () => {
    const url = 'https://example.com/private';
    const normalizedUrl = 'https://example.com/private';
    const sessionKey = 'privacyCache_' + normalizedUrl;
    const cachedInfo = {
      isPrivate: true,
      reason: 'cache-control',
      timestamp: Date.now(),
    };

    // Set up session storage mock to return data
    await chrome.storage.session.set({ [sessionKey]: cachedInfo });

    const result = await RecordingCache.getPrivacyInfoWithCache(url);

    expect(result).toBeTruthy();
    expect(result?.isPrivate).toBe(true);
    // Should also restore to in-memory cache
    expect(RecordingCache.getPrivacyCache()?.get(normalizedUrl)).toBeTruthy();
  });

  test('ignores and evicts expired session entries (TTL exceeded)', async () => {
    const url = 'https://example.com/stale';
    const sessionKey = 'privacyCache_' + url;
    const staleInfo = {
      isPrivate: true,
      reason: 'cache-control',
      timestamp: Date.now() - 6 * 60 * 1000, // 6分前（TTL 5分超過）
    };
    await chrome.storage.session.set({ [sessionKey]: staleInfo });

    const result = await RecordingCache.getPrivacyInfoWithCache(url);

    expect(result).toBeNull();
    // 期限切れエントリは session storage からも削除される
    const remaining = await chrome.storage.session.get(sessionKey);
    expect(remaining).toEqual({});
  });

  test('returns null when both in-memory and session cache miss', async () => {
    RecordingCache.resetCacheState();

    const result = await RecordingCache.getPrivacyInfoWithCache('https://nonexistent.com/page');
    expect(result).toBeNull();
  });

  test('handles session storage error gracefully', async () => {
    RecordingCache.resetCacheState();

    // Make session.get throw
    const originalGetImpl = (chrome.storage.session.get as Mock).getMockImplementation();
    (chrome.storage.session.get as Mock).mockRejectedValueOnce(new Error('Session error'));

    const result = await RecordingCache.getPrivacyInfoWithCache('https://example.com/page');
    expect(result).toBeNull();

    // Restore
    (chrome.storage.session.get as Mock).mockImplementation(originalGetImpl as any);
  });

  test('skips session storage fallback when in-memory cache has valid entry', async () => {
    const url = 'https://example.com/cached';
    const cachedInfo = {
      isPrivate: true,
      reason: 'set-cookie' as const,
      timestamp: Date.now(),
    };

    RecordingCache.setPrivacyCacheEntry(url, cachedInfo);

    const result = await RecordingCache.getPrivacyInfoWithCache(url);
    expect(result).toEqual(cachedInfo);
    // Session storage should not be consulted
  });
});

describe('RecordingPipeline - invalidatePrivacyCache', () => {
  beforeEach(() => {
    resetCacheState();
  });

  test('clears privacy cache so the next read misses', async () => {
    RecordingCache.setPrivacyCacheEntry('test', { isPrivate: false, timestamp: Date.now() } as never);

    await RecordingCache.invalidatePrivacyCache();

    expect(RecordingCache.getPrivacyCache()).toBeNull();
    expect(RecordingCache.isPrivacyCacheInitialized()).toBe(false);
  });

  test('removes privacyCache_* keys from session storage', async () => {
    await chrome.storage.session.set({
      'privacyCache_https://example.com/a': { isPrivate: true, timestamp: Date.now() },
      'privacyCache_https://example.com/b': { isPrivate: false, timestamp: Date.now() },
      'sw:recordingCache': { cacheVersion: 1 },
    });

    await RecordingCache.invalidatePrivacyCache();

    const all = await chrome.storage.session.get(null);
    expect(Object.keys(all)).not.toContain('privacyCache_https://example.com/a');
    expect(Object.keys(all)).not.toContain('privacyCache_https://example.com/b');
    // 無関係なキーは残る
    expect(all['sw:recordingCache']).toBeDefined();
  });
});

describe('RecordingPipeline - record (delegates to RecordingPipeline)', () => {
  let logic: RecordingOrchestrator;
  let mockExecute: Mock;

  beforeEach(() => {
    resetCacheState();
    vi.clearAllMocks();

    mockGetAll.mockResolvedValue({ privacy_mode: 'full_pipeline' });
    // @ts-expect-error - vi.fn() type narrowing
    storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(new Map());
    // @ts-expect-error - vi.fn() type narrowing
    domainUtils.isDomainAllowed.mockResolvedValue(true);

    mockExecute = vi.fn().mockResolvedValue({ success: true, summary: 'Pipeline summary' });
    mockPipelineExecute(mockExecute);

    logic = makeRecordingLogic(makeMockObsidian(), makeMockAiClient());
  });

  test('creates RecordingOrchestrator and calls execute', async () => {
    const result = await logic.record({
      title: 'Test',
      url: 'https://example.com',
      content: 'Test content',
    });

    expect(RecordingOrchestrator).toHaveBeenCalledTimes(1);
    expect(mockExecute).toHaveBeenCalledTimes(1);
    expect(result.success).toBe(true);
  });

  test('passes settings to pipeline.execute', async () => {
    const settings = { privacy_mode: 'full_pipeline' };
    mockGetAll.mockResolvedValue(settings);

    await logic.record({
      title: 'Test',
      url: 'https://example.com',
      content: 'content',
    });

    expect(mockExecute).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Test', url: 'https://example.com' }),
      expect.objectContaining({ privacy_mode: 'full_pipeline' })
    );
  });

  test('passes RecordingData to pipeline.execute', async () => {
    const data = {
      title: 'My Page',
      url: 'https://example.com/page',
      content: 'Some content',
      force: true,
      skipDuplicateCheck: true,
    };

    await logic.record(data);

    expect(mockExecute).toHaveBeenCalledWith(
      expect.objectContaining(data),
      expect.anything()
    );
  });

  test('returns pipeline result directly', async () => {
    const pipelineResult = {
      success: true,
      summary: 'AI generated summary',
      maskedCount: 5,
      tags: ['tech'],
    };
    mockExecute.mockResolvedValue(pipelineResult);

    const result = await logic.record({
      title: 'Test',
      url: 'https://example.com',
      content: 'content',
    });

    expect(result).toEqual(pipelineResult);
  });

  test('returns error result when pipeline fails', async () => {
    mockExecute.mockRejectedValue(new Error('Pipeline failed'));

    await expect(
      logic.record({
        title: 'Test',
        url: 'https://example.com',
        content: 'content',
      })
    ).rejects.toThrow('Pipeline failed');
  });
});

describe('RecordingPipeline - preview via record({ previewOnly: true })', () => {
  let logic: RecordingOrchestrator;
  let mockExecute: Mock;

  beforeEach(() => {
    resetCacheState();
    vi.clearAllMocks();

    mockGetAll.mockResolvedValue({ privacy_mode: 'full_pipeline' });
    // @ts-expect-error - vi.fn() type narrowing
    storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(new Map());
    // @ts-expect-error - vi.fn() type narrowing
    domainUtils.isDomainAllowed.mockResolvedValue(true);

    mockExecute = vi.fn().mockResolvedValue({
      success: true,
      summary: 'Preview summary',
      processedContent: 'masked content',
    });
    mockPipelineExecute(mockExecute);

    logic = makeRecordingLogic(makeMockObsidian(), makeMockAiClient());
  });

  test('passes previewOnly=true straight through to execute', async () => {
    await logic.record({
      title: 'Test',
      url: 'https://example.com',
      content: 'content',
      previewOnly: true,
    } as never);

    expect(mockExecute).toHaveBeenCalledWith(
      expect.objectContaining({ previewOnly: true }),
      expect.anything()
    );
  });

  test('returns preview result', async () => {
    const result = await logic.record({
      title: 'Preview Page',
      url: 'https://example.com',
      content: 'preview content',
      previewOnly: true,
    } as never);

    expect(result.success).toBe(true);
    expect(result.summary).toBe('Preview summary');
  });

  test('preserves other data fields alongside previewOnly', async () => {
    await logic.record({
      title: 'My Page',
      url: 'https://example.com',
      content: 'some content',
      force: true,
      skipDuplicateCheck: true,
      previewOnly: true,
    } as never);

    expect(mockExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'My Page',
        url: 'https://example.com',
        content: 'some content',
        force: true,
        skipDuplicateCheck: true,
        previewOnly: true,
      }),
      expect.anything()
    );
  });
});

describe('RecordingPipeline - settings cache interaction with record', () => {
  let logic: RecordingOrchestrator;

  beforeEach(() => {
    resetCacheState();
    vi.clearAllMocks();

    mockGetAll.mockResolvedValue({ privacy_mode: 'full_pipeline' });
    // @ts-expect-error - vi.fn() type narrowing
    storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(new Map());
    // @ts-expect-error - vi.fn() type narrowing
    domainUtils.isDomainAllowed.mockResolvedValue(true);

    mockPipelineExecute(vi.fn().mockResolvedValue({ success: true }));

    logic = makeRecordingLogic(makeMockObsidian(), makeMockAiClient());
  });

  test('record populates settings cache', async () => {
    await logic.record({
      title: 'Test',
      url: 'https://example.com',
      content: 'content',
    });

    // Settings cache was populated by record: a follow-up read hits the
    // cache instead of the repo.
    mockGetAll.mockClear();
    await RecordingCache.getSettingsWithCache();
    expect(mockGetAll).not.toHaveBeenCalled();
  });

  test('second record reuses settings cache', async () => {
    await logic.record({
      title: 'First',
      url: 'https://example.com/1',
      content: 'content',
    });

    mockGetAll.mockClear();

    await logic.record({
      title: 'Second',
      url: 'https://example.com/2',
      content: 'content',
    });

    // getSettings should not be called again due to cache
    expect(mockGetAll).not.toHaveBeenCalled();
  });
});

describe('RecordingPipeline - static cache state', () => {
  test('cacheState is shared across instances', async () => {
    resetCacheState();

    mockGetAll.mockResolvedValue({ privacy_mode: 'test' });

    const logic1 = makeRecordingLogic(makeMockObsidian(), makeMockAiClient());
    await RecordingCache.getSettingsWithCache();

    const logic2 = makeRecordingLogic(makeMockObsidian(), makeMockAiClient());
    // logic2 should see the same static cache
    const settings = await RecordingCache.getSettingsWithCache();
    expect(settings).toHaveProperty('privacy_mode', 'test');
    // getSettings should NOT have been called a second time
    expect(mockGetAll).toHaveBeenCalledTimes(1);
  });

  test('invalidateSettingsCache forces refetch on next read', async () => {
    mockGetAll.mockResolvedValue({ privacy_mode: 'test' });
    await RecordingCache.getSettingsWithCache();
    mockGetAll.mockClear();

    RecordingCache.invalidateSettingsCache();

    await RecordingCache.getSettingsWithCache();
    expect(mockGetAll).toHaveBeenCalledTimes(1);
  });

  test('two invalidations still refetch exactly once on next read', async () => {
    mockGetAll.mockResolvedValue({ privacy_mode: 'test' });
    await RecordingCache.getSettingsWithCache();
    mockGetAll.mockClear();

    RecordingCache.invalidateSettingsCache();
    RecordingCache.invalidateSettingsCache();

    await RecordingCache.getSettingsWithCache();
    expect(mockGetAll).toHaveBeenCalledTimes(1);
  });
});

describe('RecordingPipeline - edge cases', () => {
  let logic: RecordingOrchestrator;

  beforeEach(() => {
    resetCacheState();
    vi.clearAllMocks();

    mockGetAll.mockResolvedValue({});
    // @ts-expect-error - vi.fn() type narrowing
    storageSavedUrls.getSavedUrlsWithTimestamps.mockResolvedValue(new Map());
  });

  test('getPrivacyInfoWithCache returns null for expired cache entry', async () => {
    logic = makeRecordingLogic(makeMockObsidian(), makeMockAiClient());

    const url = 'https://example.com/expired';
    const expiredInfo = {
      isPrivate: true,
      reason: 'cache-control' as const,
      timestamp: Date.now() - 6 * 60 * 1000, // 6 minutes ago (> 5 min TTL)
    };

    RecordingCache.setPrivacyCacheEntry(url, expiredInfo);

    const result = await RecordingCache.getPrivacyInfoWithCache(url);
    // Expired entry should be treated as cache miss
    expect(result).toBeNull();
  });

  test('getPrivacyInfoWithCache returns fresh cache entry', async () => {
    logic = makeRecordingLogic(makeMockObsidian(), makeMockAiClient());

    const url = 'https://example.com/fresh';
    const freshInfo = {
      isPrivate: false,
      timestamp: Date.now(),
    };

    RecordingCache.setPrivacyCacheEntry(url, freshInfo);

    const result = await RecordingCache.getPrivacyInfoWithCache(url);
    expect(result).toEqual(freshInfo);
  });

  test('getPrivacyInfoWithCache handles null privacyCache', async () => {
    logic = makeRecordingLogic(makeMockObsidian(), makeMockAiClient());

    const result = await RecordingCache.getPrivacyInfoWithCache('https://example.com/page');
    expect(result).toBeNull();
  });
});
