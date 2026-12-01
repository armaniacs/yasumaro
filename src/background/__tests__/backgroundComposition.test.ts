/**
 * backgroundComposition.test.ts
 * Production composition contract (Candidate 2).
 *
 * Fixes that service-worker's recording paths share ONE composition: the same
 * SqliteClient (via getSharedSqliteClient, never `new SqliteClient()`), the
 * same RecordingPipeline, and the shared RecordingAdmission pre-stage. The
 * handlers must not rebuild a pipeline per message; a per-message fallback
 * would make these identity assertions impossible.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  ObsidianClient: vi.fn(),
  SqliteClient: vi.fn(),
  getSharedSqliteClient: vi.fn(),
  TabCache: vi.fn(),
  RateLimiter: vi.fn(),
  ManualContentFetcher: vi.fn(),
  AIClient: vi.fn(),
  BuiltInAIClient: vi.fn(),
  LocalAIService: vi.fn(),
  RemoteAIService: vi.fn(),
  FallbackAIService: vi.fn(),
  SessionStore: vi.fn(),
  HeaderDetector: vi.fn(),
  createRecordingOrchestrator: vi.fn(),
  getPrivacyInfoWithCache: vi.fn(),
  hasPrivacyConsent: vi.fn(),
  getSettings: vi.fn(),
  saveSavedUrlEntryMetadata: vi.fn(),
  createReviewSummaryGenerator: vi.fn(),
  RecordingCacheInstance: vi.fn(),
  SessionStoreRecordingCacheStore: vi.fn(),
}));

vi.mock('../obsidianClient.js', () => ({ ObsidianClient: mocks.ObsidianClient }));
vi.mock('../sqlite/offscreenGateway.js', () => ({
  SqliteClient: mocks.SqliteClient,
  getSharedSqliteClient: mocks.getSharedSqliteClient,
}));
vi.mock('../tabCache.js', () => ({ TabCache: mocks.TabCache }));
vi.mock('../rateLimiter.js', () => ({ RateLimiter: mocks.RateLimiter }));
vi.mock('../manualContentFetcher.js', () => ({ ManualContentFetcher: mocks.ManualContentFetcher }));
vi.mock('../aiClient.js', () => ({ AIClient: mocks.AIClient }));
vi.mock('../builtInAIClient.js', () => ({ BuiltInAIClient: mocks.BuiltInAIClient }));
vi.mock('../ai/FallbackAIService.js', () => ({ FallbackAIService: mocks.FallbackAIService }));
vi.mock('../ai/LocalAIService.js', () => ({ LocalAIService: mocks.LocalAIService }));
vi.mock('../ai/RemoteAIService.js', () => ({ RemoteAIService: mocks.RemoteAIService }));
vi.mock('../scheduling/sessionStore.js', async (importOriginal) => {
  // PBI 27-03: providerBreaker.ts reads SESSION_KEYS at module load, so the
  // mock must preserve the real constants and stub only the class.
  const actual = (await importOriginal()) as Record<string, unknown>;
  return { ...actual, SessionStore: mocks.SessionStore };
});
vi.mock('../headerDetector.js', () => ({ HeaderDetector: mocks.HeaderDetector }));
vi.mock('../recording/recordingCache.js', () => ({
  RecordingCache: { getPrivacyInfoWithCache: mocks.getPrivacyInfoWithCache },
  RecordingCacheInstance: mocks.RecordingCacheInstance,
  SessionStoreRecordingCacheStore: mocks.SessionStoreRecordingCacheStore,
}));
vi.mock('../pipeline/RecordingOrchestrator.js', () => ({
  createRecordingOrchestrator: mocks.createRecordingOrchestrator,
}));
vi.mock('../../utils/storage/privacyConsent.js', () => ({ hasPrivacyConsent: mocks.hasPrivacyConsent }));
vi.mock('../../utils/storage/encryptionSession.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    getSettings: mocks.getSettings,
    buildAllowedUrls: vi.fn().mockReturnValue(new Set()),
    clearSettingsCache: vi.fn(),
    lockSession: vi.fn().mockResolvedValue(undefined),
    API_KEY_FIELDS: ['obsidian_api_key', 'gemini_api_key', 'openai_api_key', 'openai_2_api_key', 'provider_api_key', 'github_pat'],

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

    saveSavedUrlEntryMetadata: mocks.saveSavedUrlEntryMetadata,
    getSavedUrlsWithTimestamps: vi.fn(),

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
vi.mock('../../utils/domainUtils.js', () => ({
  isDomainAllowed: vi.fn().mockResolvedValue(true),
}));
vi.mock('../aiTestProgressNotifier.js', () => ({
  notifyAiTestProgress: vi.fn(),
}));
vi.mock('../scheduling/sessionAlarmsManager.js', () => ({
  updateActivity: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../swStatePersistence.js', () => ({
  createAutoSavedBadgeTabs: vi.fn().mockReturnValue({ add: vi.fn(), has: vi.fn().mockReturnValue(false), delete: vi.fn(), restore: vi.fn() }),
}));
vi.mock('../dashboardSqliteWiring.js', () => ({
  createDashboardSqliteMessageHandler: vi.fn().mockReturnValue(vi.fn()),
}));
vi.mock('../confirmTokenManager.js', () => ({
  ensureConfirmToken: vi.fn().mockResolvedValue('token'),
  createConfirmToken: vi.fn().mockResolvedValue('token'),
  verifyConfirmToken: vi.fn().mockResolvedValue(true),
  getConfirmToken: vi.fn().mockResolvedValue('token'),
}));
vi.mock('../reviewSummaryGenerator.js', () => ({ createReviewSummaryGenerator: mocks.createReviewSummaryGenerator, downloadMarkdown: vi.fn().mockResolvedValue(true) }));

import { createBackgroundServices } from '../createBackgroundServices.js';

describe('production composition contract', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.ObsidianClient.mockImplementation(function () { return { obsidian: true }; });
    mocks.SqliteClient.mockImplementation(function () { return { sqlite: true }; });
    mocks.getSharedSqliteClient.mockReturnValue({ sqlite: true });
    mocks.TabCache.mockImplementation(function () { return { tabCache: true }; });
    mocks.RateLimiter.mockImplementation(function () { return { rateLimiter: true }; });
    mocks.ManualContentFetcher.mockImplementation(function () { return { manualContentFetcher: true }; });
    mocks.AIClient.mockImplementation(function () { return { aiClient: true }; });
    mocks.BuiltInAIClient.mockImplementation(function () { return { builtInAIClient: true }; });
    mocks.LocalAIService.mockImplementation(function () { return { localAIService: true }; });
    mocks.RemoteAIService.mockImplementation(function () { return { remoteAIService: true }; });
    mocks.FallbackAIService.mockImplementation(function () { return { fallbackAIService: true }; });
    mocks.SessionStore.mockImplementation(function () { return { sessionStore: true }; });
    mocks.HeaderDetector.mockImplementation(function () { return { headerDetector: true }; });
    mocks.createRecordingOrchestrator.mockReturnValue({ pipeline: true });
    mocks.getPrivacyInfoWithCache.mockResolvedValue(null);
    mocks.hasPrivacyConsent.mockResolvedValue(true);
    mocks.getSettings.mockResolvedValue({});
    mocks.saveSavedUrlEntryMetadata.mockResolvedValue(undefined);
    mocks.createReviewSummaryGenerator.mockReturnValue({ generateWeeklySummary: vi.fn(), generateMonthlySummary: vi.fn() });
    mocks.RecordingCacheInstance.mockImplementation(function () { return { getPrivacyInfoWithCache: mocks.getPrivacyInfoWithCache, getSettingsWithCache: vi.fn().mockResolvedValue({}), getPrivacyCache: vi.fn(), getPrivacyCacheSize: vi.fn(), setPrivacyCacheEntry: vi.fn(), scheduleCacheSave: vi.fn(), loadCacheFromSession: vi.fn().mockResolvedValue(undefined), invalidateSettingsCache: vi.fn(), ensureStorageListener: vi.fn() }; });
    mocks.SessionStoreRecordingCacheStore.mockImplementation(function () { return {}; });
  });

  it('builds the SqliteClient through getSharedSqliteClient, never `new SqliteClient()`', () => {
    createBackgroundServices();

    expect(mocks.getSharedSqliteClient).toHaveBeenCalledTimes(1);
    expect(mocks.SqliteClient).not.toHaveBeenCalled();
  });

  it('builds the shared RecordingAdmission pre-stage (PBI 2026-10-01-03)', () => {
    const composition = createBackgroundServices();

    // The three handler dep objects collapsed into one admission entry; the
    // router narrows it into the per-handler admit adapter.
    expect(typeof (composition.recordingAdmission as unknown as { admit: unknown }).admit).toBe('function');
    // Consent is read lazily per admit — the composition must not call it.
    expect(mocks.hasPrivacyConsent).not.toHaveBeenCalled();
  });

  // The consent gate's admission seam: composition wires
  // `isRecordingAllowed: () => hasPrivacyConsent()` and RecordingAdmission calls
  // it for every record kind. This pins that wiring for the valid-visit branch,
  // so cutting it fails here instead of silently letting records through
  // (per-kind coverage lives in recordingAdmission.test.ts).
  // Inventory of what else needs the gate: dev-docs/SECURITY_REVIEW_GUIDE.md
  // "Privacy-consent gating".
  it('wires the consent seam so an unconsented profile is refused at admission', async () => {
    mocks.hasPrivacyConsent.mockResolvedValue(false);
    const composition = createBackgroundServices();
    const admission = composition.recordingAdmission as unknown as {
      admit: (kind: string, sender: chrome.runtime.MessageSender) => Promise<{ rejected?: { reason?: string } }>;
    };

    const outcome = await admission.admit('valid-visit', {} as chrome.runtime.MessageSender);

    expect(outcome.rejected?.reason).toBe('privacy_consent_required');
    expect(mocks.hasPrivacyConsent).toHaveBeenCalled();
  });

  it('builds the review summary generator once with the shared AIService and SqliteClient', () => {
    createBackgroundServices();

    expect(mocks.createReviewSummaryGenerator).toHaveBeenCalledTimes(1);
    expect(mocks.createReviewSummaryGenerator).toHaveBeenCalledWith({
      aiService: { fallbackAIService: true },
      sqliteClient: { sqlite: true },
      // PBI 2026-10-19-10: the digest re-reads consent at execution time.
      isConsentGranted: expect.any(Function),
    });
  });

  it('constructs the RecordingPipeline exactly once with the shared collaborators', () => {
    createBackgroundServices();

    expect(mocks.createRecordingOrchestrator).toHaveBeenCalledTimes(1);
    expect(mocks.createRecordingOrchestrator).toHaveBeenCalledWith(
      expect.objectContaining({
        obsidian: { obsidian: true },
        aiService: { fallbackAIService: true },
        sqliteClient: { sqlite: true },
      }),
    );
  });
});
