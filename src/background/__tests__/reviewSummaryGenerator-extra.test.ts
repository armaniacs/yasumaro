import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRootFromUrl } from '../../../testDir/repoRoot.js';
const mockGetAll = vi.hoisted(() => vi.fn());
const mockSet = vi.hoisted(() => vi.fn());


vi.mock('../../utils/storage/types.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    StorageKeys: {
      REVIEW_SUMMARY_ENABLED: 'review_summary_enabled',
      REVIEW_SUMMARY_LAST_GENERATED_WEEK: 'review_summary_last_generated_week',
      REVIEW_SUMMARY_LAST_GENERATED_MONTH: 'review_summary_last_generated_month',
      LOCAL_MARKDOWN_EXPORT_PATH: 'local_markdown_export_path',
    },
    getSettings: vi.fn(),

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

    StorageKeys: {
      REVIEW_SUMMARY_ENABLED: 'review_summary_enabled',
      REVIEW_SUMMARY_LAST_GENERATED_WEEK: 'review_summary_last_generated_week',
      REVIEW_SUMMARY_LAST_GENERATED_MONTH: 'review_summary_last_generated_month',
      LOCAL_MARKDOWN_EXPORT_PATH: 'local_markdown_export_path',
    },
    getSettings: vi.fn(),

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

    StorageKeys: {
      REVIEW_SUMMARY_ENABLED: 'review_summary_enabled',
      REVIEW_SUMMARY_LAST_GENERATED_WEEK: 'review_summary_last_generated_week',
      REVIEW_SUMMARY_LAST_GENERATED_MONTH: 'review_summary_last_generated_month',
      LOCAL_MARKDOWN_EXPORT_PATH: 'local_markdown_export_path',
    },
    getSettings: vi.fn(),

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

    StorageKeys: {
      REVIEW_SUMMARY_ENABLED: 'review_summary_enabled',
      REVIEW_SUMMARY_LAST_GENERATED_WEEK: 'review_summary_last_generated_week',
      REVIEW_SUMMARY_LAST_GENERATED_MONTH: 'review_summary_last_generated_month',
      LOCAL_MARKDOWN_EXPORT_PATH: 'local_markdown_export_path',
    },
    getSettings: vi.fn(),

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

    StorageKeys: {
      REVIEW_SUMMARY_ENABLED: 'review_summary_enabled',
      REVIEW_SUMMARY_LAST_GENERATED_WEEK: 'review_summary_last_generated_week',
      REVIEW_SUMMARY_LAST_GENERATED_MONTH: 'review_summary_last_generated_month',
      LOCAL_MARKDOWN_EXPORT_PATH: 'local_markdown_export_path',
    },
    getSettings: vi.fn(),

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

    StorageKeys: {
      REVIEW_SUMMARY_ENABLED: 'review_summary_enabled',
      REVIEW_SUMMARY_LAST_GENERATED_WEEK: 'review_summary_last_generated_week',
      REVIEW_SUMMARY_LAST_GENERATED_MONTH: 'review_summary_last_generated_month',
      LOCAL_MARKDOWN_EXPORT_PATH: 'local_markdown_export_path',
    },
    getSettings: vi.fn(),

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


vi.mock('../../utils/storage/SettingsRepository.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    settingsRepository: {
      getAll: mockGetAll,
      get: vi.fn(),
      set: mockSet,
      setAll: vi.fn(),
      getMany: vi.fn(),
    },
    SettingsRepository: class {
      getAll = mockGetAll;
      get = vi.fn();
      set = mockSet;
      setAll = vi.fn();
      getMany = vi.fn();
    },
  };
});

vi.mock('../../utils/logger/types.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'resolvedUndefined',
    LogType: { INFO: 'INFO', ERROR: 'ERROR', WARN: 'WARN' },
  }),
);
vi.mock('../../utils/logger/core.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'resolvedUndefined',
    LogType: { INFO: 'INFO', ERROR: 'ERROR', WARN: 'WARN' },
  }),
);
vi.mock('../../utils/logger/api.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'resolvedUndefined',
    LogType: { INFO: 'INFO', ERROR: 'ERROR', WARN: 'WARN' },
  }),
);

vi.mock('../../utils/errorUtils.js', () => ({
  errorMessage: vi.fn((e: unknown) => (e instanceof Error ? e.message : String(e))),
}));

import {
  createReviewSummaryGenerator,
  formatAiAttempts,
  generateStatsSection,
  generateReviewMarkdown,
  hasExhaustedAiRetryBudget,
  readAiAttempts,
  REVIEW_SUMMARY_MAX_AI_ATTEMPTS,
} from '../reviewSummaryGenerator.js';
import { MAX_QUERY_ROWS } from '../../utils/computeLimits.js';
import type { AIService } from '../ai/AIService.js';
import type { AISummaryResult } from '../ai/AIService.js';
import type { SqliteClient } from '../sqlite/offscreenGateway.js';
import { addLog } from '../../utils/logger/core.js';
import { StorageKeys } from '../../utils/storage/types.js';
import { installTestSecretKek } from '../../utils/crypto/__tests__/secretKekHelper.js';

type GeneratorRepo = NonNullable<Parameters<typeof createReviewSummaryGenerator>[0]['repo']>;

function makeEntry(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    url: 'https://example.com/article',
    title: 'Example Article',
    summary: 'This is a summary.',
    tags: '#example',
    created_at: Date.now(),
    domain: 'example.com',
    visit_duration: 30000,
    scroll_ratio: 0.8,
    is_starred: 0,
    ...overrides,
  };
}

/** AIService fake + fake SQLite queryを注入したgeneratorを組み立てる */
function createHarness(repo?: GeneratorRepo, isConsentGranted: () => Promise<boolean> = () => Promise.resolve(true)) {
  const generateSummary = vi.fn<(content: string) => Promise<AISummaryResult>>();
  const aiService = {
    generateSummary,
    getSupportedModes: () => ['full_pipeline', 'local_only'],
    testConnection: vi.fn(),
  } as unknown as AIService;
  const queryMockFn = vi.fn();
  const sqliteClient = {
    queryMockFn,
    query: vi.fn().mockImplementation((op: any) => queryMockFn(op)),
  } as unknown as SqliteClient;
  const generator = createReviewSummaryGenerator({
    aiService,
    sqliteClient,
    // PBI 2026-10-19-10: the digest re-reads consent at execution time; the
    // default exercises the consented path and a test can override it.
    isConsentGranted,
    ...(repo ? { repo } : {}),
  });
  return { generateSummary, queryMock: queryMockFn, sqliteClient, generator };
}

function mockRows(rows: unknown[], total = rows.length) {
  return { success: true, data: { rows, total } } as const;
}

describe('generateWeeklySummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (globalThis as any).chrome.downloads = {
      download: vi.fn().mockResolvedValue({}),
    };
    (globalThis as any).chrome.storage.local.set = vi.fn().mockResolvedValue(undefined);
  });

  it('returns false when feature is disabled', async () => {
    const { generator } = createHarness();
    mockGetAll.mockResolvedValue({ review_summary_enabled: false } as any);
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'disabled' });
    expect(addLog).toHaveBeenCalledWith('INFO', 'Weekly review summary is disabled');
  });

  it('returns false when already generated for this week', async () => {
    const { generator } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      // The completed previous week of Wed 2026-07-08: Mon 2026-06-29 .. Sun
      // 2026-07-05 = ISO week 27 (動作変更: the digest summarizes the week
      // that has ENDED, not the week that just started).
      review_summary_last_generated_week: '2026-W27',
    } as any);
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'already-generated' });
    expect(addLog).toHaveBeenCalledWith('INFO', 'Weekly summary already generated for this week', expect.any(Object));
  });

  it('returns false when query fails', async () => {
    const { generator, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({ review_summary_enabled: true } as any);
    queryMock.mockResolvedValueOnce({
      success: false,
      error: { kind: 'unknown', message: 'Query failed', retriable: false },
    });
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'query-failed' });
  });

  it('returns false when entries array is empty', async () => {
    const { generator, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({ review_summary_enabled: true } as any);
    queryMock.mockResolvedValueOnce(mockRows([], 0));
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'no-history' });
  });

  it('generates digest using the injected AIService when summaries exist', async () => {
    const { generator, generateSummary, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
    } as any);
    queryMock.mockResolvedValueOnce(
      mockRows([makeEntry({ summary: 'First page summary' }), makeEntry({ summary: 'Second page summary' })])
    );
    generateSummary.mockResolvedValueOnce({ success: true, summary: 'AI digest text' });

    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: true, reason: 'generated' });
    expect(generateSummary).toHaveBeenCalledWith(
      expect.stringContaining('週次振り返りダイジェスト')
    );
    expect(mockSet).toHaveBeenCalled();
  });

  // PBI 2026-10-19-10: the digest joins every record in the period and sends it
  // to the AI service, so a withdrawal must stop it even with the setting on.
  it('does not send the digest to AI when consent was withdrawn', async () => {
    const { generator, generateSummary, queryMock } = createHarness(undefined, () => Promise.resolve(false));
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
    } as any);
    queryMock.mockResolvedValueOnce(
      mockRows([makeEntry({ summary: 'First page summary' }), makeEntry({ summary: 'Second page summary' })])
    );

    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));

    expect(result).toEqual({ generated: false, reason: 'no-consent' });
    expect(generateSummary).not.toHaveBeenCalled();
    // Nothing is marked as generated, so a re-granted consent can still build
    // this period's digest.
    expect(mockSet).not.toHaveBeenCalledWith(
      expect.objectContaining({ review_summary_last_generated_week: expect.anything() }),
    );
  });

  it('uses fallback digest when all entry summaries are null', async () => {
    const { generator, generateSummary, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
    } as any);
    queryMock.mockResolvedValueOnce(mockRows([makeEntry({ summary: null }), makeEntry({ summary: null })]));

    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: true, reason: 'generated' });
    expect(generateSummary).not.toHaveBeenCalled();
  });

  // PBI 2026-12-09-03 動作変更 (ユーザー可視): AI が失敗しても定型文ファイルは
  // 保存せず、生成済みにもしない。次の実行が同じ期間をやり直せる。
  it('does not save or mark generated when AI generation fails (動作変更)', async () => {
    const { generator, generateSummary, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
    } as any);
    queryMock.mockResolvedValueOnce(mockRows([makeEntry({ summary: 'Some summary' })]));
    generateSummary.mockResolvedValueOnce({ success: false, summary: '' });

    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'ai-failed' });
    expect(generateSummary).toHaveBeenCalled();
    expect((globalThis as any).chrome.downloads.download).not.toHaveBeenCalled();
    expect(mockSet).not.toHaveBeenCalledWith(
      StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_WEEK,
      expect.anything(),
    );
  });

  it('returns false when download fails and does not save week marker', async () => {
    const { generator, generateSummary, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
    } as any);
    queryMock.mockResolvedValueOnce(mockRows([makeEntry()]));
    generateSummary.mockResolvedValueOnce({ success: true, summary: 'Digest' });
    (globalThis as any).chrome.downloads.download = vi.fn().mockRejectedValue(new Error('Download error'));

    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'download-failed' });
    // PBI 2026-12-18-03: the download failure now advances the automatic
    // failure counter, and only the completion marker stays unwritten.
    expect(mockSet).toHaveBeenCalledWith(StorageKeys.REVIEW_SUMMARY_AI_RETRY_WEEK, '2026-W27:1');
    expect(mockSet).not.toHaveBeenCalledWith(
      StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_WEEK,
      expect.anything(),
    );
  });

  it('uses default export path when not configured', async () => {
    const { generator, generateSummary, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
    } as any);
    queryMock.mockResolvedValueOnce(mockRows([makeEntry()]));
    generateSummary.mockResolvedValueOnce({ success: true, summary: 'Digest' });
    (globalThis as any).chrome.downloads.download = vi.fn().mockResolvedValue({});

    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: true, reason: 'generated' });
    expect((globalThis as any).chrome.downloads.download).toHaveBeenCalledWith(
      expect.objectContaining({ filename: expect.stringContaining('Yasumaro/') })
    );
  });

  it('queries the completed previous week, not the week that just started (動作変更)', async () => {
    const { generator, generateSummary, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
    } as any);
    queryMock.mockResolvedValueOnce(mockRows([makeEntry()]));
    generateSummary.mockResolvedValueOnce({ success: true, summary: 'Digest' });

    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: true, reason: 'generated' });

    // Wed 2026-07-08 sits in ISO week 28; the digest joins the week that has
    // ENDED: Mon 2026-06-29 00:00:00.000 .. Sun 2026-07-05 23:59:59.999 local.
    expect(queryMock).toHaveBeenCalledTimes(1);
    const op = queryMock.mock.calls[0]?.[0] as { dateFrom: number; dateTo: number };
    expect(op.dateFrom).toBe(new Date(2026, 5, 29, 0, 0, 0, 0).getTime());
    expect(op.dateTo).toBe(new Date(2026, 6, 5, 23, 59, 59, 999).getTime());
    // The filename follows the period (the previous week), while "Generated
    // on" inside the file stays the firing day.
    expect((globalThis as any).chrome.downloads.download).toHaveBeenCalledWith(
      expect.objectContaining({ filename: expect.stringContaining('2026-week-27.md') })
    );
  });
});

describe('generateMonthlySummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (globalThis as any).chrome.downloads = {
      download: vi.fn().mockResolvedValue({}),
    };
    (globalThis as any).chrome.storage.local.set = vi.fn().mockResolvedValue(undefined);
  });

  it('returns false when feature is disabled', async () => {
    const { generator } = createHarness();
    mockGetAll.mockResolvedValue({ review_summary_enabled: false } as any);
    const result = await generator.generateMonthlySummary(new Date('2026-07-15'));
    expect(result).toEqual({ generated: false, reason: 'disabled' });
  });

  it('returns false when already generated for the completed month (動作変更)', async () => {
    const { generator } = createHarness();
    // Wed 2026-07-15 fires for the COMPLETED month 2026-06 (PBI 2026-12-09-02),
    // so the guard compares against the previous month's key, not July's.
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      review_summary_last_generated_month: '2026-06',
    } as any);
    const result = await generator.generateMonthlySummary(new Date('2026-07-15'));
    expect(result).toEqual({ generated: false, reason: 'already-generated' });
  });

  it('returns false when query fails', async () => {
    const { generator, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({ review_summary_enabled: true } as any);
    queryMock.mockResolvedValueOnce({
      success: false,
      error: { kind: 'unknown', message: 'Query failed', retriable: false },
    });
    const result = await generator.generateMonthlySummary(new Date('2026-07-15'));
    expect(result).toEqual({ generated: false, reason: 'query-failed' });
  });

  it('generates monthly summary with AI digest and saves', async () => {
    const { generator, generateSummary, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
    } as any);
    queryMock.mockResolvedValueOnce(mockRows([makeEntry({ summary: 'Monthly entry' })]));
    generateSummary.mockResolvedValueOnce({ success: true, summary: 'Monthly digest' });

    // Wed 2026-07-15 fires for the COMPLETED month 2026-06 (動作変更, PBI
    // 2026-12-09-02): the query window, marker, and filename all follow June.
    const result = await generator.generateMonthlySummary(new Date('2026-07-15'));
    expect(result).toEqual({ generated: true, reason: 'generated' });
    expect(generateSummary).toHaveBeenCalledWith(
      expect.stringContaining('月次振り返りダイジェスト')
    );
    expect(queryMock).toHaveBeenCalledTimes(1);
    const op = queryMock.mock.calls[0]?.[0] as { dateFrom: number; dateTo: number };
    expect(op.dateFrom).toBe(new Date(2026, 5, 1, 0, 0, 0, 0).getTime());
    expect(op.dateTo).toBe(new Date(2026, 5, 30, 23, 59, 59, 999).getTime());
    expect(mockSet).toHaveBeenCalledWith('review_summary_last_generated_month', '2026-06');
    expect((globalThis as any).chrome.downloads.download).toHaveBeenCalledWith(
      expect.objectContaining({ filename: expect.stringContaining('2026-month-06.md') })
    );
  });

  it('handles download failure correctly', async () => {
    const { generator, generateSummary, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
    } as any);
    queryMock.mockResolvedValueOnce(mockRows([makeEntry()]));
    generateSummary.mockResolvedValueOnce({ success: true, summary: 'Digest' });
    (globalThis as any).chrome.downloads.download = vi.fn().mockRejectedValue(new Error('Fail'));

    const result = await generator.generateMonthlySummary(new Date('2026-07-15'));
    expect(result).toEqual({ generated: false, reason: 'download-failed' });
    // PBI 2026-12-18-03: one automatic failure is recorded for the month, and
    // the completion marker is not written.
    expect(mockSet).toHaveBeenCalledWith(StorageKeys.REVIEW_SUMMARY_AI_RETRY_MONTH, '2026-06:1');
    expect(mockSet).not.toHaveBeenCalledWith(
      StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_MONTH,
      expect.anything(),
    );
  });
});

describe('generated marker round-trip (real SettingsRepository)', () => {
  /** Real repo over InMemoryStorageAdapter; importActual bypasses the file-level mock. */
  async function createRealRepo() {
    const actual = await vi.importActual<typeof import('../../utils/storage/SettingsRepository.js')>(
      '../../utils/storage/SettingsRepository.js'
    );
    const adapter = new actual.InMemoryStorageAdapter();
    // Migrated-profile fixture: the settings blob is the authoritative source.
    adapter.seed({ settings_migrated: { schemaVersion: 2, stage: 'completed' } });
    return new actual.SettingsRepository(adapter);
  }

  beforeEach(() => {
    (globalThis as any).chrome.downloads = {
      download: vi.fn().mockResolvedValue({}),
    };
  });

  it('short-circuits the second generate call for the same period without an AI call', async () => {
    await installTestSecretKek();
    const repo = await createRealRepo();
    await repo.set(StorageKeys.REVIEW_SUMMARY_ENABLED, true);

    const { generateSummary, queryMock, generator } = createHarness(repo);
    queryMock.mockResolvedValue(mockRows([makeEntry()]));
    generateSummary.mockResolvedValue({ success: true, summary: 'Digest' });

    const first = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(first).toEqual({ generated: true, reason: 'generated' });
    expect(generateSummary).toHaveBeenCalledTimes(1);

    // The marker write must land where the getAll() read can see it.
    expect(await repo.get(StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_WEEK)).toBe('2026-W27');

    const second = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(second).toEqual({ generated: false, reason: 'already-generated' });
    expect(generateSummary).toHaveBeenCalledTimes(1);
  });
});

describe('skip reasons (PBI 2026-12-09-03)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (globalThis as any).chrome.downloads = {
      download: vi.fn().mockResolvedValue({}),
    };
    (globalThis as any).chrome.storage.local.set = vi.fn().mockResolvedValue(undefined);
  });

  it("reports 'disabled' when the feature is off", async () => {
    const { generator } = createHarness();
    mockGetAll.mockResolvedValue({ review_summary_enabled: false } as any);
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'disabled' });
  });

  it("reports 'no-consent' when privacy consent was withdrawn", async () => {
    const { generator, generateSummary } = createHarness(undefined, () => Promise.resolve(false));
    mockGetAll.mockResolvedValue({ review_summary_enabled: true } as any);
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'no-consent' });
    expect(generateSummary).not.toHaveBeenCalled();
  });

  it("reports 'already-generated' when the period marker exists", async () => {
    const { generator } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      review_summary_last_generated_week: '2026-W27',
    } as any);
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'already-generated' });
  });

  it("reports 'query-failed' when the period query fails", async () => {
    const { generator, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({ review_summary_enabled: true } as any);
    queryMock.mockResolvedValueOnce({
      success: false,
      error: { kind: 'unknown', message: 'Query failed', retriable: false },
    });
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'query-failed' });
  });

  it("reports 'no-history' when the period has no rows", async () => {
    const { generator, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({ review_summary_enabled: true } as any);
    queryMock.mockResolvedValueOnce(mockRows([], 0));
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'no-history' });
  });

  it("reports 'generated' on success", async () => {
    const { generator, generateSummary, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
    } as any);
    queryMock.mockResolvedValueOnce(mockRows([makeEntry({ summary: 'Some summary' })]));
    generateSummary.mockResolvedValueOnce({ success: true, summary: 'Digest' });
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: true, reason: 'generated' });
  });

  it("reports 'download-failed' without marking generated when the download fails", async () => {
    const { generator, generateSummary, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
    } as any);
    queryMock.mockResolvedValueOnce(mockRows([makeEntry({ summary: 'Some summary' })]));
    generateSummary.mockResolvedValueOnce({ success: true, summary: 'Digest' });
    (globalThis as any).chrome.downloads.download = vi.fn().mockRejectedValue(new Error('Download error'));
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'download-failed' });
    expect(mockSet).not.toHaveBeenCalledWith(
      StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_WEEK,
      expect.anything(),
    );
  });

  it("reports 'ai-failed' without saving a file or marking generated when AI fails", async () => {
    const { generator, generateSummary, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
    } as any);
    queryMock.mockResolvedValueOnce(mockRows([makeEntry({ summary: 'Some summary' })]));
    generateSummary.mockResolvedValueOnce({ success: false, summary: '' });
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'ai-failed' });
    // No boilerplate file is written and the completion marker stays untouched,
    // so the next run can retry the same period.
    expect((globalThis as any).chrome.downloads.download).not.toHaveBeenCalled();
    expect(mockSet).not.toHaveBeenCalledWith(
      StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_WEEK,
      expect.anything(),
    );
  });

  it('keeps the fallback digest (generated) when rows exist but no summary sentences', async () => {
    const { generator, generateSummary, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
    } as any);
    queryMock.mockResolvedValueOnce(mockRows([makeEntry({ summary: null }), makeEntry({ summary: null })]));
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: true, reason: 'generated' });
    expect(generateSummary).not.toHaveBeenCalled();
  });
});

describe('AI-failure retry cap (PBI 2026-12-09-03)', () => {
  const RETRY_WEEK = StorageKeys.REVIEW_SUMMARY_AI_RETRY_WEEK;

  beforeEach(() => {
    vi.clearAllMocks();
    (globalThis as any).chrome.downloads = {
      download: vi.fn().mockResolvedValue({}),
    };
    (globalThis as any).chrome.storage.local.set = vi.fn().mockResolvedValue(undefined);
  });

  function failingHarness(settings: Record<string, unknown>) {
    const harness = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
      ...settings,
    } as any);
    harness.queryMock.mockResolvedValue(mockRows([makeEntry({ summary: 'Some summary' })]));
    harness.generateSummary.mockResolvedValue({ success: false, summary: '' });
    return harness;
  }

  it('records one attempt per automatic AI failure for the period', async () => {
    const { generator } = failingHarness({});
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'ai-failed' });
    expect(mockSet).toHaveBeenCalledWith(RETRY_WEEK, '2026-W27:1');
  });

  it('stops resending after 3 automatic attempts for the same period', async () => {
    const { generator, generateSummary, queryMock } = failingHarness({ [RETRY_WEEK]: '2026-W27:3' });
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: false, reason: 'ai-failed' });
    // PBI 2026-12-18-03: the cap is checked BEFORE the period query, so an
    // exhausted week no longer pays the 10k-row scan and the full join on
    // every 5-minute tick — and the AI call is not made either.
    expect(queryMock).not.toHaveBeenCalled();
    expect(generateSummary).not.toHaveBeenCalled();
    expect((globalThis as any).chrome.downloads.download).not.toHaveBeenCalled();
  });

  it('a manual run still attempts the AI call after the automatic cap is exhausted', async () => {
    const { generator, generateSummary } = failingHarness({ [RETRY_WEEK]: '2026-W27:3' });
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'), { manual: true });
    expect(result).toEqual({ generated: false, reason: 'ai-failed' });
    expect(generateSummary).toHaveBeenCalledTimes(1);
  });

  it('manual failures do not consume the automatic budget', async () => {
    // Sequential runs observe each other's counter writes through this mirror,
    // so the test pins the real accumulation behavior (no real-time waits).
    const harness = createHarness();
    let retryValue = '';
    mockGetAll.mockImplementation(async () => ({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
      ...(retryValue ? { [RETRY_WEEK]: retryValue } : {}),
    }) as any);
    harness.queryMock.mockResolvedValue(mockRows([makeEntry({ summary: 'Some summary' })]));
    harness.generateSummary.mockResolvedValue({ success: false, summary: '' });
    mockSet.mockImplementation(async (key: string, value: unknown) => {
      if (key === RETRY_WEEK) retryValue = value as string;
    });
    const date = new Date('2026-07-08');

    // 3 manual failures: each still attempts the AI call but records nothing.
    for (let i = 0; i < 3; i++) {
      expect(await harness.generator.generateWeeklySummary(date, { manual: true })).toEqual({
        generated: false,
        reason: 'ai-failed',
      });
    }
    expect(harness.generateSummary).toHaveBeenCalledTimes(3);
    expect(retryValue).toBe('');

    // The automatic budget is intact: the next automatic run still sends.
    expect(await harness.generator.generateWeeklySummary(date)).toEqual({
      generated: false,
      reason: 'ai-failed',
    });
    expect(harness.generateSummary).toHaveBeenCalledTimes(4);
    expect(retryValue).toBe('2026-W27:1');

    // 2 more automatic failures exhaust the budget of 3; the 4th automatic
    // run then skips the AI call for this period.
    expect(await harness.generator.generateWeeklySummary(date)).toEqual({
      generated: false,
      reason: 'ai-failed',
    });
    expect(await harness.generator.generateWeeklySummary(date)).toEqual({
      generated: false,
      reason: 'ai-failed',
    });
    expect(harness.generateSummary).toHaveBeenCalledTimes(6);
    expect(retryValue).toBe('2026-W27:3');
    expect(await harness.generator.generateWeeklySummary(date)).toEqual({
      generated: false,
      reason: 'ai-failed',
    });
    expect(harness.generateSummary).toHaveBeenCalledTimes(6);
  });

  it('a new period resets the attempt count', async () => {
    const { generator, generateSummary } = failingHarness({ [RETRY_WEEK]: '2026-W27:3' });
    // 2026-07-15 sits in ISO week 28; the completed week is 2026-W28.
    const result = await generator.generateWeeklySummary(new Date('2026-07-15'));
    expect(result).toEqual({ generated: false, reason: 'ai-failed' });
    expect(generateSummary).toHaveBeenCalledTimes(1);
    expect(mockSet).toHaveBeenCalledWith(RETRY_WEEK, '2026-W28:1');
  });

  it('a success clears a stale attempt counter', async () => {
    const harness = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
      [RETRY_WEEK]: '2026-W27:2',
    } as any);
    harness.queryMock.mockResolvedValue(mockRows([makeEntry({ summary: 'Some summary' })]));
    harness.generateSummary.mockResolvedValue({ success: true, summary: 'Digest' });
    const result = await harness.generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toEqual({ generated: true, reason: 'generated' });
    expect(mockSet).toHaveBeenCalledWith(RETRY_WEEK, '');
  });

  it('counts a download failure and then stops before the query (BDD: download 失敗が上限に数えられる)', async () => {
    // Sequential runs observe each other's counter writes through this mirror,
    // so the test pins the real accumulation behavior (no real-time waits).
    const harness = createHarness();
    let retryValue = '2026-W27:2';
    mockGetAll.mockImplementation(async () => ({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
      ...(retryValue ? { [RETRY_WEEK]: retryValue } : {}),
    }) as any);
    mockSet.mockImplementation(async (key: string, value: unknown) => {
      if (key === RETRY_WEEK) retryValue = value as string;
    });
    harness.queryMock.mockResolvedValue(mockRows([makeEntry({ summary: 'Some summary' })]));
    harness.generateSummary.mockResolvedValue({ success: true, summary: 'Digest' });
    (globalThis as any).chrome.downloads.download = vi.fn().mockRejectedValue(new Error('download blocked'));
    const date = new Date('2026-07-08');

    expect(await harness.generator.generateWeeklySummary(date)).toEqual({
      generated: false,
      reason: 'download-failed',
    });
    // PBI 2026-12-18-03: this path used to leave the counter untouched, so the
    // paid AI call repeated every tick with no cap.
    expect(retryValue).toBe('2026-W27:3');

    // The next automatic run is stopped before the query by the same cap.
    expect(await harness.generator.generateWeeklySummary(date)).toEqual({
      generated: false,
      reason: 'ai-failed',
    });
    expect(harness.queryMock).toHaveBeenCalledTimes(1);
    expect(harness.generateSummary).toHaveBeenCalledTimes(1);
    expect((globalThis as any).chrome.downloads.download).toHaveBeenCalledTimes(1);
  });

  it('counts a completion-marker write failure and still throws', async () => {
    // PBI 2026-12-18-03: the marker write failure must advance the counter
    // BEFORE the exception leaves (a swallowed throw would silently leave a
    // generated week without its marker), and the throw itself is unchanged.
    const harness = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
      [RETRY_WEEK]: '2026-W27:1',
    } as any);
    harness.queryMock.mockResolvedValue(mockRows([makeEntry({ summary: 'Some summary' })]));
    harness.generateSummary.mockResolvedValue({ success: true, summary: 'Digest' });
    mockSet.mockImplementation(async (key: string) => {
      if (key === StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_WEEK) throw new Error('storage quota exceeded');
    });

    await expect(harness.generator.generateWeeklySummary(new Date('2026-07-08'))).rejects.toThrow(
      'storage quota exceeded',
    );
    expect(mockSet).toHaveBeenCalledWith(RETRY_WEEK, '2026-W27:2');
  });

  it('a manual download failure does not consume the automatic budget', async () => {
    const harness = createHarness();
    let retryValue = '';
    mockGetAll.mockImplementation(async () => ({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
      ...(retryValue ? { [RETRY_WEEK]: retryValue } : {}),
    }) as any);
    mockSet.mockImplementation(async (key: string, value: unknown) => {
      if (key === RETRY_WEEK) retryValue = value as string;
    });
    harness.queryMock.mockResolvedValue(mockRows([makeEntry({ summary: 'Some summary' })]));
    harness.generateSummary.mockResolvedValue({ success: true, summary: 'Digest' });
    (globalThis as any).chrome.downloads.download = vi.fn().mockRejectedValue(new Error('download blocked'));

    expect(await harness.generator.generateWeeklySummary(new Date('2026-07-08'), { manual: true })).toEqual({
      generated: false,
      reason: 'download-failed',
    });
    expect(retryValue).toBe('');
  });

  it('queries with the batch MAX_QUERY_ROWS cap instead of an inline literal', async () => {
    // PBI 2026-12-18-03: the generator and the digest batch read the same week,
    // so both take the cap from MAX_QUERY_ROWS (QUERY_CAPS.plain). The runtime
    // value alone cannot tell the reference from a literal (both are 10000), so
    // the source is pinned too: a reintroduced `limit: 10000` fails this test.
    const harness = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
    } as any);
    harness.queryMock.mockResolvedValue(mockRows([makeEntry({ summary: 'Some summary' })]));
    harness.generateSummary.mockResolvedValue({ success: false, summary: '' });

    await harness.generator.generateWeeklySummary(new Date('2026-07-08'));

    const op = harness.queryMock.mock.calls[0]?.[0] as { limit: number };
    expect(op.limit).toBe(MAX_QUERY_ROWS);

    const source = readFileSync(
      join(repoRootFromUrl(import.meta.url), 'src/background/reviewSummaryGenerator.ts'),
      'utf8',
    );
    expect(source).toContain('limit: MAX_QUERY_ROWS');
    expect(source).not.toContain('limit: 10000');
  });
});

describe('AI attempt counter codec (PBI 2026-12-18-03)', () => {
  const KEY = '2026-W27';

  it.each([
    ['undefined', undefined],
    ['empty string (cleared counter)', ''],
    ['garbage', 'abc'],
    ['no separator', KEY],
    ['another period', '2026-W26:2'],
    ['non-integer attempt', `${KEY}:x`],
    ['fractional attempt', `${KEY}:1.5`],
    ['negative attempt', `${KEY}:-1`],
    ['nested separator', `${KEY}:2:3`],
  ])('reads %s as zero attempts', (_label, raw) => {
    expect(readAiAttempts(raw, KEY)).toBe(0);
    expect(hasExhaustedAiRetryBudget(raw, KEY)).toBe(false);
  });

  it('round-trips a normal value through serialize and parse', () => {
    expect(formatAiAttempts(KEY, 2)).toBe(`${KEY}:2`);
    expect(readAiAttempts(formatAiAttempts(KEY, 2), KEY)).toBe(2);
  });

  it('treats the cleared value as zero attempts after a success', () => {
    // Success writes '' (the clear), which must mean "no failures yet".
    expect(readAiAttempts('', KEY)).toBe(0);
    expect(hasExhaustedAiRetryBudget('', KEY)).toBe(false);
  });

  it('only reports exhaustion at or above REVIEW_SUMMARY_MAX_AI_ATTEMPTS', () => {
    expect(hasExhaustedAiRetryBudget(formatAiAttempts(KEY, REVIEW_SUMMARY_MAX_AI_ATTEMPTS - 1), KEY)).toBe(false);
    expect(hasExhaustedAiRetryBudget(formatAiAttempts(KEY, REVIEW_SUMMARY_MAX_AI_ATTEMPTS), KEY)).toBe(true);
    expect(hasExhaustedAiRetryBudget(formatAiAttempts(KEY, REVIEW_SUMMARY_MAX_AI_ATTEMPTS + 1), KEY)).toBe(true);
    // A counter for another period never spends this period's budget.
    expect(hasExhaustedAiRetryBudget('2026-W26:3', KEY)).toBe(false);
  });
});
describe('generateStatsSection (edge cases)', () => {
  it('handles entries with null visit_duration', () => {
    const entries = [makeEntry({ visit_duration: null })];
    const stats = generateStatsSection(entries);
    expect(stats).toContain('**Total entries:** 1');
  });

  it('handles entries with null domain', () => {
    const entries = [makeEntry({ domain: null })];
    const stats = generateStatsSection(entries);
    expect(stats).toContain('unknown');
  });

  it('handles many entries and only includes top 10 domains', () => {
    const entries = Array.from({ length: 15 }, (_, i) => makeEntry({ domain: `domain${i}.com` }));
    const stats = generateStatsSection(entries);
    expect(stats).toContain('domain0.com: 1 entries');
    expect(stats).toContain('domain9.com: 1 entries');
    expect(stats).not.toContain('domain10.com');
  });
});

describe('generateReviewMarkdown (edge cases)', () => {
  it('uses URL as title when title is missing', () => {
    const entries = [makeEntry({ title: null })];
    const markdown = generateReviewMarkdown('Test', entries, 'digest');
    expect(markdown).toContain('https://example.com/article');
  });

  it('shows "No summary available" when summary is missing', () => {
    const entries = [makeEntry({ summary: null })];
    const markdown = generateReviewMarkdown('Test', entries, 'digest');
    expect(markdown).toContain('No summary available');
  });

  it('handles unknown domain by parsing from URL', () => {
    const entries = [makeEntry({ domain: null })];
    const markdown = generateReviewMarkdown('Test', entries, 'digest');
    expect(markdown).toContain('example.com');
  });
});
