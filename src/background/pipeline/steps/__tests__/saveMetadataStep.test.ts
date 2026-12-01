/**
 * saveMetadataStep のテスト
 *
 * 検証対象:
 * - 全メタデータが一つの patch に集約され、saveSavedUrlEntryMetadata が
 *   一回だけ呼ばれる（field ごとの storage 書き込みがないこと）
 * - mergeTags: true でタグ累積挙動が維持されること
 * - legacy dual-write 無効時は chrome.storage 書き込みをスキップすること
 * - 失敗時に metadata patch が queue へ保持されること
 */

import { vi } from 'vitest';
import type { Mock } from 'vitest';

vi.mock('../../../../utils/logger/types.js', async () =>
  (await import('../../../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    logError: 'fn',
    LogType: { INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR', DEBUG: 'DEBUG' },
    ErrorCode: { INTERNAL_ERROR: 'INT_001', UNKNOWN_ERROR: 'UNKN_001' },
  }),
);
vi.mock('../../../../utils/logger/core.js', async () =>
  (await import('../../../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    logError: 'fn',
    LogType: { INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR', DEBUG: 'DEBUG' },
    ErrorCode: { INTERNAL_ERROR: 'INT_001', UNKNOWN_ERROR: 'UNKN_001' },
  }),
);
vi.mock('../../../../utils/logger/api.js', async () =>
  (await import('../../../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    logError: 'fn',
    LogType: { INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR', DEBUG: 'DEBUG' },
    ErrorCode: { INTERNAL_ERROR: 'INT_001', UNKNOWN_ERROR: 'UNKN_001' },
  }),
);
vi.mock('../../../../utils/storage/savedUrlRepository.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {

    saveSavedUrlEntryMetadata: vi.fn().mockResolvedValue(undefined),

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

vi.mock('../../../queue/pendingChromeStorageQueue.js', () => ({
  enqueuePendingWrite: vi.fn().mockResolvedValue(true),
}));

import { saveMetadataStep } from '../saveMetadataStep.js';
import * as savedUrlRepository from '../../../../utils/storage/savedUrlRepository.js';
import * as pendingQueue from '../../../queue/pendingChromeStorageQueue.js';
import { addLog } from '../../../../utils/logger/core.js';
import { StorageKeys } from '../../../../utils/storage/types.js';
import type { RecordingContext } from '../../types.js';

type ExplicitUndefined<T> = { [K in keyof T]?: T[K] | undefined };

function makeContext(overrides: ExplicitUndefined<RecordingContext> = {}): RecordingContext {
  return {
    data: {
      title: 'Test Page',
      url: 'https://example.com/page',
      content: 'Page content here',
      recordType: 'auto',
      maskedCount: 3,
    },
    settings: {} as any,
    force: false,
    errors: [],
    privacyResult: {
      summary: 'AI summary',
      maskedCount: 2,
      tags: ['tag1', 'tag2'],
      sentTokens: 100,
      receivedTokens: 50,
      originalTokens: 200,
      cleansedTokens: 150,
    } as any,
    ...overrides,
  } as RecordingContext;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('saveMetadataStep', () => {
  describe('一括metadata保存', () => {
    it('calls saveSavedUrlEntryMetadata exactly once when all fields exist', async () => {
      const context = makeContext({
        aiDuration: 100,
        obsidianDuration: 200,
        extractedSentencesBytes: 300,
        extractedSentencesOriginalBytes: 350,
        data: {
          title: 'Test',
          url: 'https://example.com/page',
          content: 'Page content',
          recordType: 'auto',
          maskedCount: 3,
          pageBytes: 1000,
          candidateBytes: 800,
          originalBytes: 1200,
          cleansedBytes: 900,
          aiSummaryOriginalBytes: 500,
          aiSummaryCleansedBytes: 400,
          aiSummaryCleansedElements: 5,
          aiSummaryCleansedReason: 'hard',
          aiSummaryCleansedReasons: ['reason1'],
          fallbackTriggered: true,
        } as unknown as RecordingContext['data'],
        privacyResult: {
          summary: 'AI summary',
          maskedCount: 2,
          tags: ['tag1'],
          providerName: 'openai',
          modelName: 'gpt-4',
          mode: 'full_pipeline',
          sentTokens: 100,
          receivedTokens: 50,
          originalTokens: 200,
          cleansedTokens: 150,
        } as any,
      });

      await saveMetadataStep(context);

      expect(savedUrlRepository.saveSavedUrlEntryMetadata).toHaveBeenCalledTimes(1);
      const [url, patch, options] = (savedUrlRepository.saveSavedUrlEntryMetadata as Mock).mock.calls[0] as [
        string, Record<string, unknown>, Record<string, unknown>,
      ];
      expect(url).toBe('https://example.com/page');
      expect(options.mergeTags).toBe(true);
      expect(patch).toEqual(expect.objectContaining({
        recordType: 'auto',
        maskedCount: 3,
        content: 'Page content',
        tags: ['tag1'],
        aiSummary: 'AI summary',
        originalTokens: 200,
        cleansedTokens: 150,
        sentTokens: 100,
        receivedTokens: 50,
        pageBytes: 1000,
        candidateBytes: 800,
        originalBytes: 1200,
        cleansedBytes: 900,
        aiSummaryOriginalBytes: 500,
        aiSummaryCleansedBytes: 400,
        aiSummaryCleansedElements: 5,
        aiSummaryCleansedReason: 'hard',
        aiSummaryCleansedReasons: ['reason1'],
        fallbackTriggered: true,
        aiProvider: 'openai',
        aiModel: 'gpt-4',
        privacyMode: 'full_pipeline',
        extractedSentencesBytes: 300,
        extractedSentencesOriginalBytes: 350,
        aiDuration: 100,
        obsidianDuration: 200,
      }));
    });
  });

  describe('条件分岐', () => {
    it('excludes from the patch when maskedCount=0 and privacyResult.maskedCount is also undefined', async () => {
      const context = makeContext({
        data: { title: 'Test', url: 'https://example.com', content: '', maskedCount: undefined } as unknown as RecordingContext['data'],
        privacyResult: { summary: '', maskedCount: undefined } as any,
      });

      await saveMetadataStep(context);

      const [, patch] = (savedUrlRepository.saveSavedUrlEntryMetadata as Mock).mock.calls[0] as [string, Record<string, unknown>];
      expect('maskedCount' in patch).toBe(false);
    });

    it('excludes empty content from the patch', async () => {
      const context = makeContext({
        data: { title: 'Test', url: 'https://example.com', content: '' },
      });

      await saveMetadataStep(context);

      const [, patch] = (savedUrlRepository.saveSavedUrlEntryMetadata as Mock).mock.calls[0] as [string, Record<string, unknown>];
      expect('content' in patch).toBe(false);
    });

    it('excludes empty tags array from the patch', async () => {
      const context = makeContext({
        privacyResult: { summary: '', maskedCount: 0, tags: [] } as any,
      });

      await saveMetadataStep(context);

      const [, patch] = (savedUrlRepository.saveSavedUrlEntryMetadata as Mock).mock.calls[0] as [string, Record<string, unknown>];
      expect('tags' in patch).toBe(false);
    });

    it('excludes aiSummary from the patch when privacyResult.summary is missing', async () => {
      const context = makeContext({
        privacyResult: { summary: undefined, maskedCount: 0 } as any,
      });

      await saveMetadataStep(context);

      const [, patch] = (savedUrlRepository.saveSavedUrlEntryMetadata as Mock).mock.calls[0] as [string, Record<string, unknown>];
      expect('aiSummary' in patch).toBe(false);
    });

    it('saves with "auto" when recordType is undefined', async () => {
      const context = makeContext({
        data: { title: 'Test', url: 'https://example.com', content: '', recordType: undefined } as unknown as RecordingContext['data'],
      });

      await saveMetadataStep(context);

      const [, patch] = (savedUrlRepository.saveSavedUrlEntryMetadata as Mock).mock.calls[0] as [string, Record<string, unknown>];
      expect(patch.recordType).toBe('auto');
    });
  });

  describe('legacy dual-write gate', () => {
    it('skips saving when legacy_dual_write_enabled is false', async () => {
      const context = makeContext({
        settings: { [StorageKeys.LEGACY_DUAL_WRITE_ENABLED]: false },
      });

      await saveMetadataStep(context);

      expect(savedUrlRepository.saveSavedUrlEntryMetadata).not.toHaveBeenCalled();
      expect(pendingQueue.enqueuePendingWrite).not.toHaveBeenCalled();
    });

    it('saves when legacy_dual_write_enabled is unset', async () => {
      const context = makeContext({ settings: {} });

      await saveMetadataStep(context);

      expect(savedUrlRepository.saveSavedUrlEntryMetadata).toHaveBeenCalledTimes(1);
    });
  });

  describe('失敗時の queue 保持', () => {
    it('retains the metadata patch payload in the queue on save failure', async () => {
      (savedUrlRepository.saveSavedUrlEntryMetadata as Mock).mockRejectedValueOnce(new Error('Storage error'));

      const context = makeContext({
        data: { title: 'Test', url: 'https://example.com', content: 'content', maskedCount: 3 },
        privacyResult: { summary: 'summary', maskedCount: 2, tags: ['t1'] } as any,
      });

      await saveMetadataStep(context);

      expect(pendingQueue.enqueuePendingWrite).toHaveBeenCalledTimes(1);
      const payload = (pendingQueue.enqueuePendingWrite as Mock).mock.calls[0]?.[0] as Record<string, unknown>;
      expect(payload.type).toBe('metadataPatch');
      expect(payload.key).toBe('savedUrlsWithTimestamps');
      expect(payload.url).toBe('https://example.com');
      expect(payload.refreshTimestamp).toBe(false);
      expect(payload.timestamp).toEqual(expect.any(Number));
      expect(payload.mergeTags).toBe(true);
      expect(payload.patch).toEqual(expect.objectContaining({
        recordType: 'auto',
        maskedCount: 3,
        content: 'content',
        tags: ['t1'],
        aiSummary: 'summary',
        fallbackTriggered: false,
      }));
    });

    it('logs a WARN on failure', async () => {
      (savedUrlRepository.saveSavedUrlEntryMetadata as Mock).mockRejectedValueOnce(new Error('Storage error'));

      const context = makeContext({
        data: { title: 'Test', url: 'https://example.com', content: 'content', maskedCount: 3 },
        privacyResult: { summary: '', maskedCount: 2 } as any,
      });

      await saveMetadataStep(context);

      const warnCalls = (addLog as Mock).mock.calls.filter(
        (call: unknown[]) => typeof call[1] === 'string' && (call[1] as string).includes('Failed to save')
      );
      expect(warnCalls.length).toBeGreaterThan(0);
    });

    it('logs ERROR when the save fails and the queue cannot persist either (double failure)', async () => {
      (savedUrlRepository.saveSavedUrlEntryMetadata as Mock).mockRejectedValueOnce(new Error('Storage error'));
      (pendingQueue.enqueuePendingWrite as Mock).mockResolvedValueOnce(false);

      const context = makeContext({
        data: { title: 'Test', url: 'https://example.com', content: 'content', maskedCount: 3 },
        privacyResult: { summary: '', maskedCount: 2 } as any,
      });

      await saveMetadataStep(context);

      const errorCalls = (addLog as Mock).mock.calls.filter(
        (call: unknown[]) => typeof call[1] === 'string' && (call[1] as string).includes('Failed to queue metadata patch for retry')
      );
      expect(errorCalls.length).toBe(1);
    });

    it('logs no queue ERROR when the fallback queue persists', async () => {
      (savedUrlRepository.saveSavedUrlEntryMetadata as Mock).mockRejectedValueOnce(new Error('Storage error'));
      (pendingQueue.enqueuePendingWrite as Mock).mockResolvedValueOnce(true);

      const context = makeContext({
        data: { title: 'Test', url: 'https://example.com', content: 'content', maskedCount: 3 },
        privacyResult: { summary: '', maskedCount: 2 } as any,
      });

      await saveMetadataStep(context);

      const errorCalls = (addLog as Mock).mock.calls.filter(
        (call: unknown[]) => typeof call[1] === 'string' && (call[1] as string).includes('Failed to queue metadata patch for retry')
      );
      expect(errorCalls.length).toBe(0);
    });

    it('logs no WARN when all succeed', async () => {
      const context = makeContext({
        data: { title: 'Test', url: 'https://example.com', content: '', maskedCount: undefined } as unknown as RecordingContext['data'],
        privacyResult: undefined,
      });

      await saveMetadataStep(context);

      const failCalls = (addLog as Mock).mock.calls.filter(
        (call: unknown[]) => typeof call[1] === 'string' && (call[1] as string).includes('Failed to save')
      );
      expect(failCalls.length).toBe(0);
    });
  });
});

// --- PBI 2026-09-22-04 review fix: empty-tags regenerate clears the mirror ---
describe('saveMetadataStep — regenerate with zero tags', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('emits an explicit empty tags patch and replaces (mergeTags=false)', async () => {
    const context = makeContext({
      data: {
        title: 'Test Page',
        url: 'https://example.com/page',
        content: 'Page content here',
        targetEntryId: 7,
      },
      privacyResult: {
        summary: 'AI summary',
        maskedCount: 2,
        tags: [],
      } as never,
    });
    await saveMetadataStep(context);

    const saveMock = savedUrlRepository.saveSavedUrlEntryMetadata as unknown as Mock;
    expect(saveMock).toHaveBeenCalledTimes(1);
    const [, patch, options] = saveMock.mock.calls[0] as unknown as [
      string,
      Record<string, unknown>,
      { mergeTags: boolean },
    ];
    expect(patch.tags).toEqual([]);
    expect(options.mergeTags).toBe(false);
  });

  it('normal records keep the accumulate merge (no targetEntryId)', async () => {
    const context = makeContext();
    await saveMetadataStep(context);

    const saveMock = savedUrlRepository.saveSavedUrlEntryMetadata as unknown as Mock;
    const [, , options] = saveMock.mock.calls[0] as unknown as [
      string,
      Record<string, unknown>,
      { mergeTags: boolean },
    ];
    expect(options.mergeTags).toBe(true);
  });
});
