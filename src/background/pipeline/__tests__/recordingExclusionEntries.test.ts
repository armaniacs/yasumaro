/**
 * recordingExclusionEntries.test.ts
 * PBI 2026-12-09-06 — omnibox / Alt+Shift+Y / context-menu entries honor
 * exclusions (entry → pipeline verdict).
 *
 * The three entries ride the shared recordTabContent core, which no longer
 * sends `force`. These tests pin the pipeline verdict for the exact payload
 * shape the entries send (manual, no force, skipAi:false):
 * excluded pages are NOT recorded, NEVER reach the AI step, and produce an
 * exclusion notice (reason + popup guidance) instead of the raw-code error
 * card. The popup's "record anyway" (explicit force:true) still records.
 *
 * No real-time waits: the orchestrator is built with noStepDelay and fully
 * mocked I/O (same seams as RecordingPipeline.test.ts).
 */
import { vi } from 'vitest';;
import type { MockedClass } from 'vitest';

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
  buildPendingPage: vi.fn((fields: Record<string, unknown>, now: number) => ({ ...fields, timestamp: now })),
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

import * as storage from '../../../utils/storage/types.js';
import * as storageSavedUrls from '../../../utils/storage/savedUrlRepository.js';
import * as domainUtils from '../../../utils/domainUtils.js';
import * as permissionManager from '../../../utils/permissionManager.js';
import { TrustChecker } from '../../../utils/trustChecker.js';
import { PrivacyPipeline } from '../../privacyPipeline.js';
import { ObsidianClient } from '../../obsidianClient.js';
import { createRecordingOrchestrator } from '../RecordingOrchestrator.js';
import { noStepDelay } from '../../__tests__/helpers/makeRecordingLogic.js';
import { buildRecordRequest, buildOfflineRetryRequest } from '../../recordRequestBuilder.js';
import { shouldNotifyExclusion } from '../recordingOutcome.js';
import type { OutcomeAdapters } from '../recordingOutcome.js';
import type { RecordingData } from '../../../messaging/types.js';

const MockedObsidianClient = ObsidianClient as MockedClass<typeof ObsidianClient>;
const MockedPrivacyPipeline = PrivacyPipeline as MockedClass<typeof PrivacyPipeline>;
const MockedTrustChecker = TrustChecker as unknown as MockedClass<typeof TrustChecker>;

// Only the privacy-relevant fields matter here; the pipeline reads no others.
// AUTO_SAVE_PRIVACY_BEHAVIOR=skip so a private page is denied (not auto-saved).
const mockSettings = {
  PRIVACY_MODE: 'full_pipeline',
  PII_SANITIZE_LOGS: true,
  TAG_SUMMARY_MODE: false,
  AUTO_SAVE_PRIVACY_BEHAVIOR: 'skip',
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

function makeAdapters(): OutcomeAdapters & {
  notifier: {
    notifyError: ReturnType<typeof vi.fn<(title: string, message: string) => void>>;
    notifySaveSuccess: ReturnType<typeof vi.fn<(title: string) => void>>;
    notifyObsidianConflict: ReturnType<typeof vi.fn<(title: string) => void>>;
    notifyExclusionBlocked: ReturnType<typeof vi.fn<(title: string, reasonLabel: string) => void>>;
  };
} {
  return {
    notifier: {
      notifyError: vi.fn<(title: string, message: string) => void>(),
      notifySaveSuccess: vi.fn<(title: string) => void>(),
      notifyObsidianConflict: vi.fn<(title: string) => void>(),
      notifyExclusionBlocked: vi.fn<(title: string, reasonLabel: string) => void>(),
    },
    pending: { addPending: vi.fn() },
    skipRecorder: { recordSkip: vi.fn() },
  };
}

function makePipeline(
  getPrivacyInfo: (url: string) => Promise<any>,
  adapters: OutcomeAdapters,
  aiClient: unknown = makeAiClient(),
) {
  return createRecordingOrchestrator({
    getPrivacyInfoWithCache: getPrivacyInfo,
    getSettingsWithCache: async () => mockSettings,
    isConsentGranted: async () => true,
    obsidian: makeObsidian() as never,
    aiService: aiClient as never,
    sqliteClient: null as never,
    outcomeAdapters: adapters,
    stepDelay: noStepDelay,
  });
}

/** The exact payload shape the 3 entries send: manual, no force. */
function entryRequest(url: string, extra: Record<string, unknown> = {}) {
  return buildRecordRequest('manual', {
    title: 'Entry page',
    url,
    content: 'page body',
    skipAi: false,
    ...extra,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.keys(mockStorage).forEach((key) => delete mockStorage[key]);

  // @ts-expect-error - mock
  storage.StorageKeys = {
    PRIVACY_MODE: 'PRIVACY_MODE',
    PII_SANITIZE_LOGS: 'PII_SANITIZE_LOGS',
    TAG_SUMMARY_MODE: 'TAG_SUMMARY_MODE',
    AUTO_SAVE_PRIVACY_BEHAVIOR: 'AUTO_SAVE_PRIVACY_BEHAVIOR',
    DOMAIN_WHITELIST: 'DOMAIN_WHITELIST',
    DOMAIN_SUBDOMAIN_MATCHING: 'DOMAIN_SUBDOMAIN_MATCHING',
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

describe('exclusion entries (PBI 2026-12-09-06)', () => {
  let mockProcess: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockProcess = vi.fn().mockResolvedValue({ summary: 'AI summary', maskedCount: 0 });
    MockedPrivacyPipeline.mockImplementation(function (this: any) {
      this.process = mockProcess;
    });
    MockedObsidianClient.mockImplementation(function (this: any) {
      this.appendToDailyNote = vi.fn();
    });
    // clearAllMocks keeps implementations: reset the trust stub every test so
    // the untrusted-domain case cannot leak into later cases.
    MockedTrustChecker.mockImplementation(function (this: any) {
      this.checkDomain = vi.fn().mockResolvedValue({
        canProceed: true,
        showAlert: false,
        reason: undefined,
        trustResult: { level: 'trusted', source: 'jp-anchor' as const },
      });
    });
  });

  it('excluded domain: no record, no AI send, exclusion notice with reason', async () => {
    // @ts-expect-error - mock
    domainUtils.isDomainAllowed.mockResolvedValue(false);
    const adapters = makeAdapters();
    const pipeline = makePipeline(async () => ({ isPrivate: false }), adapters);

    const result = await pipeline.record(
      entryRequest('https://blocked.example.com/page'),
      { settings: mockSettings },
    );

    expect(result.success).toBe(false);
    expect(result.error).toContain('DOMAIN_BLOCKED');
    // Excluded pages never reach the AI step.
    expect(mockProcess).not.toHaveBeenCalled();
    // Reason notified with popup guidance; no raw-code error card.
    expect(adapters.notifier.notifyExclusionBlocked).toHaveBeenCalledTimes(1);
    // Label pinned to the real en message, not expect.any(String): a wrong
    // code→label branch used to pass the loose matcher (PBI 2026-12-18-02).
    expect(adapters.notifier.notifyExclusionBlocked).toHaveBeenCalledWith(
      'Entry page',
      'excluded by the domain filter',
    );
    expect(adapters.notifier.notifyError).not.toHaveBeenCalled();
  });

  it('untrusted domain: no record, no AI send, exclusion notice', async () => {
    MockedTrustChecker.mockImplementation(function (this: any) {
      this.checkDomain = vi.fn().mockResolvedValue({
        canProceed: false,
        showAlert: false,
        reason: 'untrusted',
        trustResult: { level: 'untrusted', source: 'none' as const },
      });
    });
    const adapters = makeAdapters();
    const pipeline = makePipeline(async () => ({ isPrivate: false }), adapters);

    const result = await pipeline.record(
      entryRequest('https://shady.example.com/'),
      { settings: mockSettings },
    );

    expect(result.success).toBe(false);
    expect(result.error).toContain('DOMAIN_NOT_TRUSTED');
    expect(mockProcess).not.toHaveBeenCalled();
    expect(adapters.notifier.notifyExclusionBlocked).toHaveBeenCalledTimes(1);
    // PBI 2026-12-18-02: the trust refusal shows its own label — the old
    // if/else resolver returned this code's label as the *else* branch, so any
    // third exclusion code would have been mislabelled silently.
    expect(adapters.notifier.notifyExclusionBlocked).toHaveBeenCalledWith(
      'Entry page',
      'domain is not trusted for recording',
    );
    expect(adapters.notifier.notifyError).not.toHaveBeenCalled();
  });

  it('private page: no record, no AI send, exclusion notice with privacy reason', async () => {
    const adapters = makeAdapters();
    const pipeline = makePipeline(
      async () => ({ isPrivate: true, reason: 'cache-control', headers: {} }),
      adapters,
    );

    const result = await pipeline.record(
      entryRequest('https://mail.example.com/inbox'),
      { settings: mockSettings },
    );

    expect(result.success).toBe(false);
    expect(result.error).toContain('PRIVATE_PAGE_DETECTED');
    expect(mockProcess).not.toHaveBeenCalled();
    expect(adapters.notifier.notifyExclusionBlocked).toHaveBeenCalledTimes(1);
    expect(adapters.notifier.notifyError).not.toHaveBeenCalled();
  });

  it('normal page: recorded with AI summarization, no exclusion notice', async () => {
    const adapters = makeAdapters();
    const pipeline = makePipeline(async () => ({ isPrivate: false }), adapters);

    const result = await pipeline.record(
      entryRequest('https://example.com/article'),
      { settings: mockSettings },
    );

    expect(result.success).toBe(true);
    expect(mockProcess).toHaveBeenCalled();
    expect(adapters.notifier.notifyExclusionBlocked).not.toHaveBeenCalled();
  });

  it('popup "record anyway" (explicit force) still records an excluded domain', async () => {
    // @ts-expect-error - mock
    domainUtils.isDomainAllowed.mockResolvedValue(false);
    const adapters = makeAdapters();
    const pipeline = makePipeline(async () => ({ isPrivate: false }), adapters);

    const result = await pipeline.record(
      entryRequest('https://blocked.example.com/page', { force: true }),
      { settings: mockSettings },
    );

    expect(result.success).toBe(true);
    expect(adapters.notifier.notifyExclusionBlocked).not.toHaveBeenCalled();
  });

  it('falls back to the generic error notice when the notifier lacks the exclusion seam', async () => {
    // @ts-expect-error - mock
    domainUtils.isDomainAllowed.mockResolvedValue(false);
    const full = makeAdapters();
    const { notifyExclusionBlocked: _dropped, ...legacyNotifier } = full.notifier;
    void _dropped;
    const adapters: OutcomeAdapters = {
      ...full,
      notifier: legacyNotifier,
    };
    const pipeline = makePipeline(async () => ({ isPrivate: false }), adapters);

    const result = await pipeline.record(
      entryRequest('https://blocked.example.com/page'),
      { settings: mockSettings },
    );

    expect(result.success).toBe(false);
    expect(result.error).toContain('DOMAIN_BLOCKED');
    expect(mockProcess).not.toHaveBeenCalled();
    expect(legacyNotifier.notifyError).toHaveBeenCalledTimes(1);
  });
});

/**
 * PBI 2026-12-18-05 — the exclusion notice belongs to surfaces with no screen
 * of their own. Each case below is the payload the real caller builds, so the
 * SOURCE_POLICY row (not the gate) decides who explains the refusal.
 */
describe('exclusion notice surface (PBI 2026-12-18-05)', () => {
  let mockProcess: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockProcess = vi.fn().mockResolvedValue({ summary: 'AI summary', maskedCount: 0 });
    MockedPrivacyPipeline.mockImplementation(function (this: any) {
      this.process = mockProcess;
    });
    MockedObsidianClient.mockImplementation(function (this: any) {
      this.appendToDailyNote = vi.fn();
    });
    MockedTrustChecker.mockImplementation(function (this: any) {
      this.checkDomain = vi.fn().mockResolvedValue({
        canProceed: true,
        showAlert: false,
        reason: undefined,
        trustResult: { level: 'trusted', source: 'jp-anchor' as const },
      });
    });
  });

  it('popup preview of a private page: no exclusion notice, no error notice', async () => {
    const adapters = makeAdapters();
    const pipeline = makePipeline(
      async () => ({ isPrivate: true, reason: 'cache-control', headers: {} }),
      adapters,
    );

    const result = await pipeline.record(
      // Exactly what recordingHandlers.ts:262-270 builds for PREVIEW_RECORD.
      buildRecordRequest('manual', {
        title: 'Preview page',
        url: 'https://mail.example.com/inbox',
        content: 'page body',
        skipAi: false,
        previewOnly: true,
      }),
      { settings: mockSettings },
    );

    expect(result.error).toContain('PRIVATE_PAGE_DETECTED');
    // The popup renders the reason inline plus a "Record Anyway" button, so an
    // OS notice would repeat it and point at a window the user is in.
    expect(adapters.notifier.notifyExclusionBlocked).not.toHaveBeenCalled();
    expect(adapters.notifier.notifyError).not.toHaveBeenCalled();
  });

  it('popup preview of a blocked domain: no exclusion notice, no generic error notice', async () => {
    // @ts-expect-error - mock
    domainUtils.isDomainAllowed.mockResolvedValue(false);
    const adapters = makeAdapters();
    const pipeline = makePipeline(async () => ({ isPrivate: false }), adapters);

    const result = await pipeline.record(
      buildRecordRequest('manual', {
        title: 'Preview page',
        url: 'https://blocked.example.com/page',
        content: 'page body',
        skipAi: false,
        previewOnly: true,
      }),
      { settings: mockSettings },
    );

    expect(result.error).toContain('DOMAIN_BLOCKED');
    // The popup renders the refusal itself, so an exclusion code must produce
    // neither card: the exclusion notice AND the generic raw-code card are
    // both OS notifications the user already has on screen (PBI 2026-12-18-05).
    expect(adapters.notifier.notifyExclusionBlocked).not.toHaveBeenCalled();
    expect(adapters.notifier.notifyError).not.toHaveBeenCalled();
  });

  it('popup save of a blocked domain: no exclusion notice, no generic error notice', async () => {
    // @ts-expect-error - mock
    domainUtils.isDomainAllowed.mockResolvedValue(false);
    const adapters = makeAdapters();
    const pipeline = makePipeline(async () => ({ isPrivate: false }), adapters);

    const result = await pipeline.record(
      // recordingHandlers.ts:307 builds SAVE_RECORD with source 'save'.
      buildRecordRequest('save', {
        title: 'Saved page',
        url: 'https://blocked.example.com/page',
        content: 'page body',
        skipAi: false,
      }),
      { settings: mockSettings },
    );

    expect(result.error).toContain('DOMAIN_BLOCKED');
    expect(adapters.notifier.notifyExclusionBlocked).not.toHaveBeenCalled();
    expect(adapters.notifier.notifyError).not.toHaveBeenCalled();
  });

  it('offline retry of a blocked domain: no exclusion notice, no generic error notice', async () => {
    // @ts-expect-error - mock
    domainUtils.isDomainAllowed.mockResolvedValue(false);
    const adapters = makeAdapters();
    const pipeline = makePipeline(async () => ({ isPrivate: false }), adapters);

    // offlineQueueProcessor.ts:207 rebuilds the retry through this builder.
    const result = await pipeline.record(
      buildOfflineRetryRequest({
        title: 'Queued page',
        url: 'https://blocked.example.com/page',
        content: 'page body',
      }),
      { settings: mockSettings },
    );

    expect(result.error).toContain('DOMAIN_BLOCKED');
    // Up to MAX_RETRY_COUNT alarm replays would otherwise repeat the notice.
    expect(adapters.notifier.notifyExclusionBlocked).not.toHaveBeenCalled();
    expect(adapters.notifier.notifyError).not.toHaveBeenCalled();
  });

  it('regenerate of a blocked domain: no exclusion notice, no generic error notice', async () => {
    // @ts-expect-error - mock
    domainUtils.isDomainAllowed.mockResolvedValue(false);
    const adapters = makeAdapters();
    const pipeline = makePipeline(async () => ({ isPrivate: false }), adapters);

    const result = await pipeline.record(
      // recordingHandlers.ts:373 builds REGENERATE_SUMMARY with this source;
      // the dashboard converts the failure for its own panel.
      buildRecordRequest('regenerate', {
        title: 'Regenerated page',
        url: 'https://blocked.example.com/page',
        content: 'page body',
        targetEntryId: 7,
      }),
      { settings: mockSettings },
    );

    expect(result.error).toContain('DOMAIN_BLOCKED');
    expect(adapters.notifier.notifyExclusionBlocked).not.toHaveBeenCalled();
    expect(adapters.notifier.notifyError).not.toHaveBeenCalled();
  });

  it('auto valid-visit keeps the legacy generic notice for an exclusion code', async () => {
    // recordType 'auto' is not a manual surface, so the NN05 surface policy
    // never applied to it: an exclusion code still produces the generic raw
    // code card and never the popup-guidance notice.
    // @ts-expect-error - mock
    domainUtils.isDomainAllowed.mockResolvedValue(false);
    const adapters = makeAdapters();
    const pipeline = makePipeline(async () => ({ isPrivate: false }), adapters);

    const result = await pipeline.record(
      buildRecordRequest('valid-visit', {
        title: 'Visited page',
        url: 'https://blocked.example.com/page',
        content: 'page body',
      }),
      { settings: mockSettings },
    );

    expect(result.error).toContain('DOMAIN_BLOCKED');
    expect(adapters.notifier.notifyExclusionBlocked).not.toHaveBeenCalled();
    expect(adapters.notifier.notifyError).toHaveBeenCalledTimes(1);
  });

  it('documented residual: popup direct send (manual, no preview) still notifies once', async () => {
    // PII_CONFIRMATION_UI disabled (previewFlow.ts:88-98) sends MANUAL_RECORD
    // with source 'manual' and no previewOnly, so the policy flag cannot tell
    // it apart from an entry. Accepted residual (PBI 2026-12-18-05):
    // (1) the setting defaults to true (defaults.ts), so this is not the
    // default path; (2) the popup still shows the failure inline with a force
    // retry (recordSession.ts:600-656); (3) the guidance is therefore
    // redundant, not wrong. Revisit when ManualRecordMessage or the sender
    // contract changes.
    // @ts-expect-error - mock
    domainUtils.isDomainAllowed.mockResolvedValue(false);
    const adapters = makeAdapters();
    const pipeline = makePipeline(async () => ({ isPrivate: false }), adapters);

    const result = await pipeline.record(
      buildRecordRequest('manual', {
        title: 'Direct page',
        url: 'https://blocked.example.com/page',
        content: 'page body',
        skipAi: false,
        previewOnly: false,
      }),
      { settings: mockSettings },
    );

    expect(result.error).toContain('DOMAIN_BLOCKED');
    expect(adapters.notifier.notifyExclusionBlocked).toHaveBeenCalledTimes(1);
    expect(adapters.notifier.notifyExclusionBlocked).toHaveBeenCalledWith(
      'Direct page',
      'excluded by the domain filter',
    );
    // Only one card: the exclusion notice replaces the generic one.
    expect(adapters.notifier.notifyError).not.toHaveBeenCalled();
  });
});

describe('shouldNotifyExclusion (PBI 2026-12-18-05)', () => {
  const data = (fields: Partial<RecordingData>): RecordingData => ({
    title: 'T',
    url: 'https://example.com/',
    content: 'c',
    ...fields,
  });

  it('is the only place that decides: previewOnly false + flag true notifies', () => {
    expect(shouldNotifyExclusion(data({ previewOnly: false, exclusionNotice: true }))).toBe(true);
    expect(shouldNotifyExclusion(data({ exclusionNotice: true }))).toBe(true);
  });

  it('preview always wins over the surface flag', () => {
    expect(shouldNotifyExclusion(data({ previewOnly: true, exclusionNotice: true }))).toBe(false);
    expect(shouldNotifyExclusion(data({ previewOnly: true, exclusionNotice: false }))).toBe(false);
  });

  it('an absent flag means no notice (entry surfaces must opt in)', () => {
    expect(shouldNotifyExclusion(data({}))).toBe(false);
    expect(shouldNotifyExclusion(data({ previewOnly: false }))).toBe(false);
    expect(shouldNotifyExclusion(data({ exclusionNotice: false }))).toBe(false);
  });
});
