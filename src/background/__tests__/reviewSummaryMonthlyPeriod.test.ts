/**
 * reviewSummaryMonthlyPeriod.test.ts (PBI 2026-12-09-02)
 *
 * The monthly digest summarizes the COMPLETED previous month, not the month
 * that just started: a 1st-of-month firing carries the previous month's full
 * data. Fixed-date tests only — no real-time waits.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useTimerClock } from '../../../testDir/waitPolicy.js';
import {
  getMonthPeriod,
  buildCompletedMonthPeriod,
  createReviewSummaryGenerator,
} from '../reviewSummaryGenerator.js';
import { getNextMonthFirstDayAt } from '../scheduling/alarmRegistry.js';
import { StorageKeys } from '../../utils/storage/types.js';

function monthWindow(year: number, monthIndex: number): { start: number; end: number } {
  return getMonthPeriod(new Date(year, monthIndex, 15, 12, 0, 0));
}

describe('buildCompletedMonthPeriod (PBI 2026-12-09-02)', () => {
  it('maps a 1st-of-month firing to the previous month', () => {
    const period = buildCompletedMonthPeriod(new Date(2026, 1, 1, 9, 0, 0));

    expect(period.storageKey).toBe('2026-01');
    expect(period.label).toBe('2026年1月');
    const january = monthWindow(2026, 0);
    expect(period.start).toBe(january.start);
    expect(period.end).toBe(january.end);
  });

  it('crosses the year boundary: Jan 1 maps to the previous December', () => {
    const period = buildCompletedMonthPeriod(new Date(2026, 0, 1, 9, 0, 0));

    expect(period.storageKey).toBe('2025-12');
    const december = monthWindow(2025, 11);
    expect(period.start).toBe(december.start);
    expect(period.end).toBe(december.end);
  });

  it('maps a mid-month run to the previous month', () => {
    const period = buildCompletedMonthPeriod(new Date(2026, 6, 15, 12, 0, 0));

    expect(period.storageKey).toBe('2026-06');
  });

  it('covers the full short February window after it ends', () => {
    const period = buildCompletedMonthPeriod(new Date(2026, 2, 1, 9, 0, 0));

    expect(period.storageKey).toBe('2026-02');
    const february = monthWindow(2026, 1);
    expect(period.start).toBe(february.start);
    expect(period.end).toBe(february.end);
    // 2026 is not a leap year: the window ends on Feb 28.
    expect(new Date(period.end).getDate()).toBe(28);
  });
});

describe('getNextMonthFirstDayAt (PBI 2026-12-09-02)', () => {
  beforeEach(() => {
    useTimerClock();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('schedules the upcoming 1st at 09:00 from mid-month', () => {
    vi.setSystemTime(new Date(2026, 0, 15, 12, 0, 0).getTime());

    expect(getNextMonthFirstDayAt(9, 0)).toBe(new Date(2026, 1, 1, 9, 0, 0, 0).getTime());
  });

  it('moves past the 1st firing so the next reservation is the following month', () => {
    // One second after the Feb 1 firing: the next run is Mar 1, not Feb 1 again.
    vi.setSystemTime(new Date(2026, 1, 1, 9, 0, 1).getTime());

    expect(getNextMonthFirstDayAt(9, 0)).toBe(new Date(2026, 2, 1, 9, 0, 0, 0).getTime());
  });

  it('rolls over short months: Jan 31 reserves Feb 1', () => {
    vi.setSystemTime(new Date(2026, 0, 31, 23, 0, 0).getTime());

    expect(getNextMonthFirstDayAt(9, 0)).toBe(new Date(2026, 1, 1, 9, 0, 0, 0).getTime());
  });

  it('rolls over short months: Feb 28 reserves Mar 1', () => {
    vi.setSystemTime(new Date(2026, 1, 28, 12, 0, 0).getTime());

    expect(getNextMonthFirstDayAt(9, 0)).toBe(new Date(2026, 2, 1, 9, 0, 0, 0).getTime());
  });

  it('crosses the year boundary: December reserves Jan 1 of the next year', () => {
    vi.setSystemTime(new Date(2025, 11, 15, 12, 0, 0).getTime());

    expect(getNextMonthFirstDayAt(9, 0)).toBe(new Date(2026, 0, 1, 9, 0, 0, 0).getTime());
  });
});

describe('generateMonthlySummary targets the completed month (PBI 2026-12-09-02)', () => {
  let storageState: Record<string, unknown>;

  const mockRepo = {
    getAll: vi.fn(),
    set: vi.fn(async (key: string, value: unknown) => {
      Object.assign(storageState, { [key]: value });
    }),
  };
  const mockAiService = { generateSummary: vi.fn() };
  const mockSqliteClient = { query: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    storageState = {
      review_summary_enabled: true,
      review_summary_last_generated_week: '',
      review_summary_last_generated_month: '',
      local_markdown_export_path: '/tmp/export',
    };
    mockRepo.getAll.mockImplementation(() => Promise.resolve({ ...storageState }));
    mockAiService.generateSummary.mockResolvedValue({ success: true, summary: 'digest' });
    mockSqliteClient.query.mockResolvedValue({
      success: true,
      data: {
        rows: [
          {
            id: 1,
            url: 'https://example.com/article',
            title: 'Example',
            summary: 'entry summary',
            domain: 'example.com',
            created_at: new Date(2026, 0, 15).getTime(),
            visit_duration: 10000,
          },
        ],
      },
    });

    globalThis.chrome = {
      downloads: { download: vi.fn().mockResolvedValue(123) },
    } as unknown as typeof chrome;
  });

  it('queries the previous month and stores the generated key under the target month', async () => {
    const generator = createReviewSummaryGenerator({
      aiService: mockAiService,
      sqliteClient: mockSqliteClient,
      repo: mockRepo,
      isConsentGranted: () => Promise.resolve(true),
    } as unknown as Parameters<typeof createReviewSummaryGenerator>[0]);

    // BDD scenario 1: 1st-of-month run summarizes the previous month.
    const ok = await generator.generateMonthlySummary(new Date(2026, 1, 1, 9, 0, 0));

    expect(ok).toEqual({ generated: true, reason: 'generated' });
    const january = monthWindow(2026, 0);
    expect(mockSqliteClient.query).toHaveBeenCalledWith({
      dateFrom: january.start,
      dateTo: january.end,
      limit: 10000,
    });
    expect(mockRepo.set).toHaveBeenCalledWith(
      StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_MONTH,
      '2026-01',
    );
    const downloadArg = vi.mocked(globalThis.chrome.downloads.download).mock.calls[0]![0] as {
      filename: string;
    };
    expect(downloadArg.filename).toContain('2026-month-01.md');
  });

  it('uses a different key than a same-month generation, so both can coexist', async () => {
    const generator = createReviewSummaryGenerator({
      aiService: mockAiService,
      sqliteClient: mockSqliteClient,
      repo: mockRepo,
      isConsentGranted: () => Promise.resolve(true),
    } as unknown as Parameters<typeof createReviewSummaryGenerator>[0]);

    // BDD pitfall: a user who already generated for the firing month keeps
    // that marker; the completed-month run still proceeds (different key).
    storageState[StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_MONTH] = '2026-02';
    mockRepo.getAll.mockImplementation(() => Promise.resolve({ ...storageState }));

    const ok = await generator.generateMonthlySummary(new Date(2026, 1, 1, 9, 0, 0));

    expect(ok).toEqual({ generated: true, reason: 'generated' });
    expect(mockRepo.set).toHaveBeenCalledWith(
      StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_MONTH,
      '2026-01',
    );
  });
});
