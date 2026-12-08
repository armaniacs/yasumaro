import { describe, it, expect, vi, beforeEach } from 'vitest';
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
  generateStatsSection,
  generateReviewMarkdown,
} from '../reviewSummaryGenerator.js';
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
    expect(result).toBe(false);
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
    expect(result).toBe(false);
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
    expect(result).toBe(false);
  });

  it('returns false when entries array is empty', async () => {
    const { generator, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({ review_summary_enabled: true } as any);
    queryMock.mockResolvedValueOnce(mockRows([], 0));
    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toBe(false);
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
    expect(result).toBe(true);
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

    expect(result).toBe(false);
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
    expect(result).toBe(true);
    expect(generateSummary).not.toHaveBeenCalled();
  });

  it('uses fallback digest when AI generation fails', async () => {
    const { generator, generateSummary, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({
      review_summary_enabled: true,
      local_markdown_export_path: 'Yasumaro',
    } as any);
    queryMock.mockResolvedValueOnce(mockRows([makeEntry({ summary: 'Some summary' })]));
    generateSummary.mockResolvedValueOnce({ success: false, summary: '' });

    const result = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(result).toBe(true);
    expect(generateSummary).toHaveBeenCalled();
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
    expect(result).toBe(false);
    expect(mockSet).not.toHaveBeenCalled();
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
    expect(result).toBe(true);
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
    expect(result).toBe(true);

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
    expect(result).toBe(false);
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
    expect(result).toBe(false);
  });

  it('returns false when query fails', async () => {
    const { generator, queryMock } = createHarness();
    mockGetAll.mockResolvedValue({ review_summary_enabled: true } as any);
    queryMock.mockResolvedValueOnce({
      success: false,
      error: { kind: 'unknown', message: 'Query failed', retriable: false },
    });
    const result = await generator.generateMonthlySummary(new Date('2026-07-15'));
    expect(result).toBe(false);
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
    expect(result).toBe(true);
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
    expect(result).toBe(false);
    expect(mockSet).not.toHaveBeenCalled();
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
    expect(first).toBe(true);
    expect(generateSummary).toHaveBeenCalledTimes(1);

    // The marker write must land where the getAll() read can see it.
    expect(await repo.get(StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_WEEK)).toBe('2026-W27');

    const second = await generator.generateWeeklySummary(new Date('2026-07-08'));
    expect(second).toBe(false);
    expect(generateSummary).toHaveBeenCalledTimes(1);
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
