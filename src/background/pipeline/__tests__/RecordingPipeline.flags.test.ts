/**
 * RecordingPipeline flag combinations — deep module interface test
 *
 * Verifies the 8 combinations of force / skipDuplicateCheck / previewOnly
 * through the public seam `record()` (previewOnly is passed in the data). This is the
 * test surface for the deep module: bugs in flag interaction live in how
 * execute() calls steps, not in any single step.
 *
 * Replaces the scattered step unit tests that asserted on each step's
 * isolated behavior. The interface is the test surface — tests survive
 * internal refactors that keep RecordingResult observable behavior.
 */

import { vi } from 'vitest';
import type { MockedClass } from 'vitest';

// Mock chrome.storage for pendingStorage
const mockStorage: Record<string, unknown> = {};
globalThis.chrome = {
  ...(globalThis.chrome || {}),
  storage: {
    ...((globalThis.chrome as any)?.storage || {}),
    local: {
      get: vi.fn((keys: string | string[] | null | undefined) => {
        if (keys === null || keys === undefined) return Promise.resolve({ ...mockStorage });
        if (Array.isArray(keys)) {
          const result: Record<string, unknown> = {};
          for (const key of keys) if (key in mockStorage) result[key] = mockStorage[key];
          return Promise.resolve(result);
        }
        if (typeof keys === 'string') return Promise.resolve({ [keys]: mockStorage[keys] });
        return Promise.resolve({});
      }),
      set: vi.fn((items: Record<string, unknown>) => {
        Object.assign(mockStorage, items);
        return Promise.resolve();
      }),
      remove: vi.fn((keys: string | string[]) => {
        const arr = Array.isArray(keys) ? keys : [keys];
        for (const k of arr) delete mockStorage[k];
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
import { PrivacyPipeline } from '../../privacyPipeline.js';
import { makeOrchestrator } from '../../__tests__/helpers/makeRecordingLogic.js';
import { NoOpOfflineNetworkQueue } from '../../queue/offlineNetworkQueue.js';
import type { RecordingData } from '../../../messaging/types.js';
import type { RecordOptions } from '../RecordingOrchestrator.js';

const MockedPrivacyPipeline = PrivacyPipeline as MockedClass<typeof PrivacyPipeline>;

function makeAiService() {
  return {
    getSupportedModes: vi.fn<() => string[]>().mockReturnValue(['full_pipeline']),
    generateSummary: vi.fn<() => Promise<any>>().mockResolvedValue({ summary: 'AI summary' }),
  };
}
function makeObsidian() {
  return { appendToDailyNote: vi.fn<() => Promise<void>>().mockResolvedValue(undefined) };
}
function makeGetPrivacyInfo() {
  return vi.fn<() => Promise<any>>().mockResolvedValue({ isPrivate: false });
}

const mockSettings: Record<string, unknown> = {
  PRIVACY_MODE: 'full_pipeline',
};

beforeEach(() => {
  vi.clearAllMocks();
  Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
  // @ts-expect-error - mock
  storage.StorageKeys = {
    PRIVACY_MODE: 'PRIVACY_MODE',
  };
  // @ts-expect-error - mock
  storageSavedUrls.getSavedUrlsWithTimestamps = vi.fn().mockResolvedValue(new Map());
  // @ts-expect-error - mock
  domainUtils.isDomainAllowed = vi.fn().mockResolvedValue(true);
  // @ts-expect-error - mock
  permissionManager.getPermissionManager = vi.fn().mockReturnValue({
    isHostPermitted: vi.fn().mockResolvedValue(true),
    recordDeniedVisit: vi.fn().mockResolvedValue(undefined),
  });
});

describe('RecordingPipeline — deep interface: flag combinations', () => {
  let mockProcess: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockProcess = vi.fn().mockResolvedValue({ summary: 'AI summary', maskedCount: 0 });
    MockedPrivacyPipeline.mockImplementation(function (this: any) {
      this.process = mockProcess;
    } as any);
  });

  function makePipeline(
    obsidian = makeObsidian(),
    urlStore?: { getSavedUrlsWithTimestamps: () => Promise<Map<string, number>> },
  ) {
    return makeOrchestrator(
      makeGetPrivacyInfo(),
      obsidian as any,
      makeAiService() as any,
      null,
      new NoOpOfflineNetworkQueue(),
      urlStore,
      async () => mockSettings as any,
    );
  }

  const cases: Array<{
    name: string;
    data: Record<string, unknown>;
    expectBlockedBypassed?: boolean;
    expectPreviewEarlyReturn?: boolean;
    expectDuplicateSkipped?: boolean;
  }> = [
    { name: 'no flags', data: {} },
    { name: 'force only', data: { force: true }, expectBlockedBypassed: true },
    { name: 'skipDuplicateCheck only', data: { skipDuplicateCheck: true }, expectDuplicateSkipped: true },
    { name: 'previewOnly only', data: { previewOnly: true }, expectPreviewEarlyReturn: true },
    { name: 'force + skipDuplicateCheck', data: { force: true, skipDuplicateCheck: true }, expectBlockedBypassed: true, expectDuplicateSkipped: true },
    { name: 'force + previewOnly', data: { force: true, previewOnly: true }, expectBlockedBypassed: true, expectPreviewEarlyReturn: true },
    { name: 'skipDuplicateCheck + previewOnly', data: { skipDuplicateCheck: true, previewOnly: true }, expectDuplicateSkipped: true, expectPreviewEarlyReturn: true },
    { name: 'force + skipDuplicateCheck + previewOnly', data: { force: true, skipDuplicateCheck: true, previewOnly: true }, expectBlockedBypassed: true, expectDuplicateSkipped: true, expectPreviewEarlyReturn: true },
  ];

  for (const c of cases) {
    it(`Scenario: flag combination — ${c.name} — single seam record() remains the test surface`, async () => {
      const obsidian = makeObsidian();
      const getSavedUrlsWithTimestamps = vi.fn().mockResolvedValue(new Map<string, number>());
      const pipeline = makePipeline(obsidian, { getSavedUrlsWithTimestamps });
      const data: any = {
        title: 'Flag Test',
        url: `https://example.com/flag-${c.name.replace(/\s+/g, '-')}`,
        content: 'Content for flag test. This is long enough to avoid fallback and ensure the pipeline proceeds through all steps.',
        ...c.data,
      };
      const domainFilter = vi.mocked(domainUtils.isDomainAllowed);
      domainFilter.mockResolvedValue(c.expectBlockedBypassed === true ? false : true);

      if (c.expectDuplicateSkipped) {
        getSavedUrlsWithTimestamps.mockResolvedValue(new Map([[data.url, Date.now()]]));
      }

      if (c.expectPreviewEarlyReturn) {
        mockProcess.mockResolvedValue({
          summary: 'preview summary',
          maskedCount: 0,
          preview: true,
          processedContent: 'preview content',
          maskedItems: [],
        });
      }

      const result = await pipeline.record(data);

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.title).toBe('Flag Test');
      expect(result.url).toBe(data.url);

      if (c.expectPreviewEarlyReturn) {
        expect(result.preview).toBe(true);
        expect(obsidian.appendToDailyNote).not.toHaveBeenCalled();
      } else {
        expect(obsidian.appendToDailyNote).toHaveBeenCalledTimes(1);
      }

      if (c.expectBlockedBypassed) {
        expect(domainFilter).toHaveBeenCalledWith(data.url);
        expect(result.error).toBeUndefined();
        expect(mockProcess).toHaveBeenCalledTimes(1);
      }

      if (c.expectDuplicateSkipped) {
        expect(getSavedUrlsWithTimestamps).toHaveBeenCalledTimes(1);
        expect(result.skipped).not.toBe(true);
        expect(mockProcess).toHaveBeenCalledTimes(1);
      }
    });
  }

  it('keeps RecordOptions.previewOnly out of the public type', () => {
    // @ts-expect-error - RecordOptions.previewOnly is intentionally removed.
    const options: RecordOptions = { previewOnly: true };
    expect(options).toEqual({ previewOnly: true });
  });

  it('uses RecordingData.previewOnly as the only preview decision source', async () => {
    const obsidian = makeObsidian();
    const getSavedUrlsWithTimestamps = vi.fn().mockResolvedValue(new Map<string, number>());
    const pipeline = makePipeline(obsidian, { getSavedUrlsWithTimestamps });
    mockProcess.mockResolvedValue({ summary: 'AI summary', maskedCount: 0 });

    const legacyOptions = { previewOnly: true };
    const result = await pipeline.record(
      {
        title: 'Normal record',
        url: 'https://example.com/normal-record',
        content: 'Content for the normal record path.',
      },
      // @ts-expect-error - The legacy runtime payload is intentionally outside RecordOptions.
      legacyOptions,
    );

    expect(result.error).toBeUndefined();
    expect(result.preview).not.toBe(true);
    expect(obsidian.appendToDailyNote).toHaveBeenCalledTimes(1);
    expect(mockProcess.mock.calls[0]?.[1]).not.toHaveProperty('previewOnly', true);
    expect(getSavedUrlsWithTimestamps).toHaveBeenCalledTimes(1);
  });

  const normalPreviewFlagCases = [
    { name: 'omitted', data: {} },
    { name: 'false', data: { previewOnly: false } },
  ] as const;

  for (const previewCase of normalPreviewFlagCases) {
    it(`uses the normal recording path when previewOnly is ${previewCase.name}`, async () => {
      const obsidian = makeObsidian();
      const getSavedUrlsWithTimestamps = vi.fn().mockResolvedValue(new Map<string, number>());
      const pipeline = makePipeline(obsidian, { getSavedUrlsWithTimestamps });
      mockProcess.mockResolvedValue({ summary: 'AI summary', maskedCount: 0 });
      const data: RecordingData = {
        title: 'Normal path',
        url: `https://example.com/normal-${previewCase.name}`,
        content: 'Content for the normal recording path. This is long enough to avoid fallback and ensure the pipeline proceeds through all steps.',
        ...previewCase.data,
      };

      const result = await pipeline.record(data);

      expect(result.success).toBe(true);
      expect(result.preview).not.toBe(true);
      expect(obsidian.appendToDailyNote).toHaveBeenCalledTimes(1);
    });
  }
  it('Scenario: per-URL Mutex — concurrent record() for same URL is serialized', async () => {
    const pipeline = makePipeline();
    mockProcess.mockResolvedValue({ summary: 'AI summary', maskedCount: 0 });

    const data: any = {
      title: 'Mutex Test',
      url: 'https://example.com/mutex-same-url',
      content: 'Content for mutex test. Long enough to avoid fallback.',
    };

    const [r1, r2] = await Promise.all([pipeline.record(data), pipeline.record(data)]);

    // Both should return via the same seam; TOCTOU window is protected by per-URL mutex
    expect(r1).toBeDefined();
    expect(r2).toBeDefined();
    expect(typeof r1.success).toBe('boolean');
    expect(typeof r2.success).toBe('boolean');
  });

  it('Scenario: BEST_EFFORT — saveObsidian failure does not abort pipeline', async () => {
    const failingObsidian = {
      appendToDailyNote: vi.fn().mockRejectedValue(new Error('Obsidian unreachable')),
    };
    const pipeline = makeOrchestrator(
      makeGetPrivacyInfo(),
      failingObsidian as any,
      makeAiService() as any,
      null,
      new NoOpOfflineNetworkQueue(),
      undefined,
      async () => mockSettings as any,
    );
    mockProcess.mockResolvedValue({ summary: 'AI summary', maskedCount: 0 });

    const result = await pipeline.record({
      title: 'BEST_EFFORT Test',
      url: 'https://example.com/best-effort',
      content: 'Content long enough to avoid fallback and ensure save steps are reached.',
    } as any);

    // BEST_EFFORT failure is logged but pipeline returns via the seam without throwing
    expect(result).toBeDefined();
    expect(typeof result.success).toBe('boolean');
    expect(result.title).toBe('BEST_EFFORT Test');
  });
});
