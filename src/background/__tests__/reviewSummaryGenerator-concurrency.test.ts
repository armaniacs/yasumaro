import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useTimerClock } from '../../../testDir/waitPolicy.js';
import { createReviewSummaryGenerator } from '../reviewSummaryGenerator.js';

describe('VULN-002: TOCTOU race in review summary generation', () => {
    let storageState: Record<string, unknown>;

    const mockRepo = {
        getAll: vi.fn(),
        set: vi.fn(async (key: string, value: unknown) => {
            Object.assign(storageState, { [key]: value });
        }),
    };

    const mockAiService = {
        generateSummary: vi.fn(),
    };

    const mockSqliteClient = {
        query: vi.fn(),
    };

    beforeEach(() => {
        vi.clearAllMocks();
        useTimerClock();
        storageState = {
            review_summary_enabled: true,
            review_summary_last_generated_week: '',
            review_summary_last_generated_month: '',
            local_markdown_export_path: '/tmp/export',
        };

        mockRepo.getAll.mockImplementation(() => Promise.resolve({ ...storageState }));

        globalThis.chrome = {
            storage: {
                local: {
                    set: vi.fn().mockImplementation((items: Record<string, unknown>) => {
                        Object.assign(storageState, items);
                        return Promise.resolve();
                    }),
                },
            },
            downloads: {
                download: vi.fn().mockResolvedValue(123),
            },
        } as unknown as typeof chrome;
    });

    it('serializes concurrent weekly summary requests so only one proceeds', async () => {
        mockSqliteClient.query.mockResolvedValue({
            success: true,
            data: { rows: [{ summary: 'test entry', url: 'https://example.com', domain: 'example.com', title: 'Test' }] },
        });

        // Slow AI generation to widen the TOCTOU window
        let aiCallCount = 0;
        mockAiService.generateSummary.mockImplementation(async () => {
            aiCallCount++;
            await vi.advanceTimersByTimeAsync(50);
            return { success: true, summary: `digest ${aiCallCount}` };
        });

        const generator = createReviewSummaryGenerator({
            aiService: mockAiService,
            sqliteClient: mockSqliteClient,
            repo: mockRepo,
            // PBI 2026-10-19-10: this suite pins the mutex, not the gate.
            isConsentGranted: () => Promise.resolve(true),
        } as unknown as Parameters<typeof createReviewSummaryGenerator>[0]);

        // Fire two concurrent weekly summary requests for the same week
        const targetDate = new Date('2026-07-08');
        const [result1, result2] = await Promise.all([
            generator.generateWeeklySummary(targetDate),
            generator.generateWeeklySummary(targetDate),
        ]);

        // After fix: one succeeds, the other is deduplicated (returns a
        // non-generated reason instead of true)
        // Before fix (vulnerable): both return true (both call AI and download)
        const generatedCount = [result1, result2].filter((r) => r.generated).length;
        expect(generatedCount).toBe(1);
        expect(mockAiService.generateSummary).toHaveBeenCalledTimes(1);
    });

    it('serializes concurrent monthly summary requests so only one proceeds', async () => {
        mockSqliteClient.query.mockResolvedValue({
            success: true,
            data: { rows: [{ summary: 'test entry', url: 'https://example.com', domain: 'example.com', title: 'Test' }] },
        });

        let aiCallCount = 0;
        mockAiService.generateSummary.mockImplementation(async () => {
            aiCallCount++;
            await vi.advanceTimersByTimeAsync(50);
            return { success: true, summary: `digest ${aiCallCount}` };
        });

        const generator = createReviewSummaryGenerator({
            aiService: mockAiService,
            sqliteClient: mockSqliteClient,
            repo: mockRepo,
            // PBI 2026-10-19-10: this suite pins the mutex, not the gate.
            isConsentGranted: () => Promise.resolve(true),
        } as unknown as Parameters<typeof createReviewSummaryGenerator>[0]);

        const targetDate = new Date('2026-07-15');
        const [result1, result2] = await Promise.all([
            generator.generateMonthlySummary(targetDate),
            generator.generateMonthlySummary(targetDate),
        ]);

        const generatedCount = [result1, result2].filter((r) => r.generated).length;
        expect(generatedCount).toBe(1);
        expect(mockAiService.generateSummary).toHaveBeenCalledTimes(1);
    });
});
