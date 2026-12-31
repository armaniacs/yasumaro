/**
 * pipelineText.test.ts (PBI-17 + Checking Team 2026-09-22 stage split)
 * Unit tests for the stage-split selectors (selectExtractionInput /
 * selectDisplayText) plus cross-step parity: the same context fed to
 * extractSentencesStep and formatMarkdownStep must resolve consistently —
 * extraction cannot see extractedSentences (its own output), display can.
 */

import { vi } from 'vitest';;
import type { Mock } from 'vitest';

vi.mock('../../../utils/sentenceExtractor.js', () => ({
  getCompressionStats: vi.fn(),
}));
vi.mock('../../../utils/sentenceExtractorHybrid.js', () => ({
  extractSentencesHybrid: vi.fn(),
}));
vi.mock('../../../utils/localeUtils.js', () => ({
  getUserLocale: vi.fn().mockReturnValue('en-US'),
  formatShortTime: (value: Date | string | number) =>
    new Date(value).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
  formatLocaleDateTime: (value: Date | string | number) =>
    new Date(value).toLocaleString('en-US'),
}));

import { getCompressionStats } from '../../../utils/sentenceExtractor.js';
import { extractSentencesHybrid } from '../../../utils/sentenceExtractorHybrid.js';
import {
  selectExtractionInput,
  selectDisplayText,
  PIPELINE_TEXT_EMPTY_FALLBACK,
  type PipelineTextSource,
} from '../pipelineText.js';
import { extractSentencesStep } from '../steps/extractSentencesStep.js';
import { formatMarkdownStep } from '../steps/formatMarkdownStep.js';
import type { RecordingContext } from '../types.js';

// Selectors treat absent and undefined identically (falsy / `?.` reads), so
// the helper omits keys instead of writing explicit undefined values, which
// exactOptionalPropertyTypes rejects on optional props.
function source(overrides: PipelineTextSource = {}): PipelineTextSource {
  return { ...overrides };
}

function fullContext(overrides: Partial<RecordingContext>): RecordingContext {
  return {
    data: { url: 'https://example.com/page', title: 'Test Page', content: 'C' },
    settings: {},
    force: false,
    errors: [],
    ...overrides,
  } as RecordingContext;
}

describe('selectExtractionInput priority table (extraction stage — no extractedSentences)', () => {
  it('prefers sanitizedSummary over privacyResult.summary and truncatedContent', () => {
    const text = selectExtractionInput(
      source({
        sanitizedSummary: 'sanitized',
        privacyResult: { summary: 'privacy' },
        truncatedContent: 'truncated',
      }),
    );

    expect(text).toBe('sanitized');
  });

  it('falls back to privacyResult.summary when sanitizedSummary is empty string', () => {
    const text = selectExtractionInput(
      source({
        sanitizedSummary: '',
        privacyResult: { summary: 'privacy' },
        truncatedContent: 'truncated',
      }),
    );

    expect(text).toBe('privacy');
  });

  it('falls back to truncatedContent when upper sources are missing', () => {
    const text = selectExtractionInput(source({ truncatedContent: 'truncated' }));

    expect(text).toBe('truncated');
  });

  it('returns empty string when all sources are empty', () => {
    expect(selectExtractionInput(source({}))).toBe('');
    expect(selectExtractionInput(source({ sanitizedSummary: '', truncatedContent: '' }))).toBe('');
  });
});

describe('selectDisplayText priority table (display stage — extractedSentences wins)', () => {
  it('prefers extractedSentences joined with \\n\\n when all sources present', () => {
    const text = selectDisplayText(
      source({
        extractedSentences: ['L0-A', 'L0-B'],
        sanitizedSummary: 'sanitized',
        privacyResult: { summary: 'privacy' },
        truncatedContent: 'truncated',
      }),
    );

    expect(text).toBe('L0-A\n\nL0-B');
  });

  it('falls back to sanitizedSummary when extractedSentences is empty', () => {
    const text = selectDisplayText(
      source({
        extractedSentences: [],
        sanitizedSummary: 'sanitized',
        privacyResult: { summary: 'privacy' },
      }),
    );

    expect(text).toBe('sanitized');
  });

  it('falls back to truncatedContent when upper sources are missing', () => {
    const text = selectDisplayText(source({ truncatedContent: 'truncated' }));

    expect(text).toBe('truncated');
  });

  it('keeps the display fallback literal byte-equal', () => {
    expect(PIPELINE_TEXT_EMPTY_FALLBACK).toBe('Summary not available.');
    expect(PIPELINE_TEXT_EMPTY_FALLBACK.length).toBe(22);
    expect(selectDisplayText(source({})) || PIPELINE_TEXT_EMPTY_FALLBACK).toBe(
      'Summary not available.',
    );
  });
});

describe('step parity via the stage-split selectors', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (getCompressionStats as Mock).mockReturnValue({
      originalLength: 100,
      extractedLength: 50,
      compressionRatio: 2,
      sentenceCount: 5,
      extractedCount: 2,
    });
    (extractSentencesHybrid as Mock).mockResolvedValue(['SENT-X']);
  });

  it('both steps select sanitizedSummary-derived text for the same context', async () => {
    const ctx = fullContext({
      extractedSentences: [],
      sanitizedSummary: 'PARITY-SUMMARY-TEXT',
      privacyResult: { summary: 'PARITY-PRIVACY', maskedCount: 0 } as any,
      truncatedContent: 'PARITY-TRUNCATED',
    });

    await extractSentencesStep(ctx);
    const formatted = await formatMarkdownStep(ctx);

    expect((extractSentencesHybrid as Mock).mock.calls[0]![0]).toBe('PARITY-SUMMARY-TEXT');
    expect(formatted.markdownEntryData?.summary).toBe('PARITY-SUMMARY-TEXT');
  });

  it('both steps select truncatedContent when upper sources are missing', async () => {
    const ctx = fullContext({
      truncatedContent: 'PARITY-TRUNCATED',
    });

    await extractSentencesStep(ctx);
    const formatted = await formatMarkdownStep(ctx);

    expect((extractSentencesHybrid as Mock).mock.calls[0]![0]).toBe('PARITY-TRUNCATED');
    expect(formatted.markdownEntryData?.summary).toBe('PARITY-TRUNCATED');
  });

  it('all empty: extraction skipped, format shows the byte-equal fallback', async () => {
    const ctx = fullContext({
      sanitizedSummary: '',
      truncatedContent: '',
    });

    const extracted = await extractSentencesStep(ctx);
    const formatted = await formatMarkdownStep(ctx);

    expect(extractSentencesHybrid).not.toHaveBeenCalled();
    expect(extracted.extractedSentences).toBeUndefined();
    expect(formatted.markdownEntryData?.summary).toBe('Summary not available.');
    expect(formatted.markdown).toContain('Summary not available.');
  });
});
