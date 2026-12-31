/**
 * formatMarkdownStep のテスト
 *
 * 検証対象:
 * - sanitizedSummary が優先される
 * - privacyResult.summary がフォールバックとして使われる
 * - 両方ない場合は 'Summary not available.' が使われる
 * - sanitizeForObsidian で title と summary がサニタイズされる
 * - markdown 形式が正しい（タイムスタンプ + リンク + AI要約）
 */

import { vi } from 'vitest';;
import type { MockedFunction } from 'vitest';

vi.mock('../../../../utils/localeUtils.js', () => ({
  getUserLocale: vi.fn().mockReturnValue('en-US'),
  formatShortTime: (value: Date | string | number) =>
    new Date(value).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
  formatLocaleDateTime: (value: Date | string | number) =>
    new Date(value).toLocaleString('en-US'),
}));
vi.mock('../../../../utils/markdownSanitizer.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const overrides = {
    sanitizeForObsidian: vi.fn((text: string) => text),
    sanitizeUrlForMarkdownTarget: vi.fn((url: string) => url),
    // Spy that calls through to the real implementation so link-breakout
    // escaping is exercised by integration tests while call-sites are assertable.
    sanitizeForMarkdownLinkText: vi.fn((text: string) => (actual.sanitizeForMarkdownLinkText as (t: string) => string)(text)),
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

import { formatMarkdownStep } from '../formatMarkdownStep.js';
import { sanitizeForObsidian, sanitizeUrlForMarkdownTarget, sanitizeForMarkdownLinkText } from '../../../../utils/markdownSanitizer.js';
import type { RecordingContext } from '../../types.js';

const mockSanitize = sanitizeForObsidian as MockedFunction<typeof sanitizeForObsidian>;
const mockSanitizeUrl = sanitizeUrlForMarkdownTarget as MockedFunction<typeof sanitizeUrlForMarkdownTarget>;
const mockSanitizeLinkText = sanitizeForMarkdownLinkText as unknown as MockedFunction<typeof sanitizeForMarkdownLinkText>;

type ExplicitUndefined<T> = { [K in keyof T]?: T[K] | undefined };

function makeContext(overrides: ExplicitUndefined<RecordingContext> = {}): RecordingContext {
  return {
    data: {
      title: 'Test Page',
      url: 'https://example.com/page',
      content: 'Some content',
    },
    settings: {} as any,
    force: false,
    errors: [],
    privacyResult: {
      summary: 'AI generated summary',
      maskedCount: 0,
    } as any,
    ...overrides,
  } as RecordingContext;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockSanitize.mockImplementation((text: string) => text);
  mockSanitizeUrl.mockImplementation((url: string) => url);
});

describe('formatMarkdownStep', () => {
  describe('summary の優先順位', () => {
    it('prefers extractedSentences (L0) with the highest priority', async () => {
      const context = makeContext({
        extractedSentences: ['L0 extracted sentence 1', 'L0 extracted sentence 2'],
        sanitizedSummary: 'AI summary from privacy pipeline',
        privacyResult: { summary: 'AI summary', maskedCount: 0 } as any,
      });

      const result = await formatMarkdownStep(context);

      // L0 extracted sentences should be used
      expect(result.markdown).toContain('L0 extracted sentence 1');
      expect(result.markdown).toContain('L0 extracted sentence 2');
      // AI summary should NOT be used
      expect(result.markdown).not.toContain('AI summary from privacy pipeline');
    });

    it('uses sanitizedSummary when extractedSentences is missing', async () => {
      const context = makeContext({
        extractedSentences: undefined,
        sanitizedSummary: 'Prioritized summary',
        privacyResult: { summary: 'AI summary', maskedCount: 0 } as any,
      });

      const result = await formatMarkdownStep(context);

      expect(result.markdown).toContain('Prioritized summary');
      expect(mockSanitize).toHaveBeenCalledWith('Prioritized summary');
    });

    it('prefers sanitizedSummary with the highest priority', async () => {
      const context = makeContext({
        sanitizedSummary: 'Prioritized summary',
        privacyResult: { summary: 'AI summary', maskedCount: 0 } as any,
      });

      const result = await formatMarkdownStep(context);

      expect(result.markdown).toContain('Prioritized summary');
      expect(mockSanitize).toHaveBeenCalledWith('Prioritized summary');
    });

    it('uses privacyResult.summary when sanitizedSummary is missing', async () => {
      const context = makeContext({
        sanitizedSummary: undefined,
        privacyResult: { summary: 'AI summary', maskedCount: 0 } as any,
      });

      const result = await formatMarkdownStep(context);

      expect(result.markdown).toContain('AI summary');
      expect(mockSanitize).toHaveBeenCalledWith('AI summary');
    });

    it('uses "Summary not available." when both are missing', async () => {
      const context = makeContext({
        sanitizedSummary: undefined,
        privacyResult: undefined,
      });

      const result = await formatMarkdownStep(context);

      expect(result.markdown).toContain('Summary not available.');
    });
  });

  describe('sanitizeForObsidian 呼び出し', () => {
    it('sanitizes title with sanitizeForMarkdownLinkText and summary with sanitizeForObsidian', async () => {
      mockSanitize.mockImplementation((text: string) => `[SANITIZED]${text}`);

      const context = makeContext({
        data: { title: 'Page [Title](link)', url: 'https://example.com', content: '' },
        sanitizedSummary: 'Summary [link](http://evil.com)',
      });

      await formatMarkdownStep(context);

      // Title now goes through the link-text sanitizer (VULN-001).
      expect(mockSanitizeLinkText).toHaveBeenCalledWith('Page [Title](link)');
      // Summary still goes through sanitizeForObsidian.
      expect(mockSanitize).toHaveBeenCalledWith('Summary [link](http://evil.com)');
    });
  });

  describe('VULN-001 title link-closure regression', () => {
    it('a title suffix `](url)` must not close the [title](url) wrapper', async () => {
      const context = makeContext({
        data: { title: 'foo](https://evil.example)', url: 'https://example.com/page', content: '' },
        sanitizedSummary: 'Summary text',
      });

      const result = await formatMarkdownStep(context);

      // The attacker-chosen destination must not appear as a live link target.
      expect(result.markdown).not.toContain('](https://evil.example)');
      // The legitimate page URL is still present as the link target.
      expect(result.markdown).toContain('](https://example.com/page)');
    });

    it('title is passed through sanitizeForMarkdownLinkText before wrapping', async () => {
      const context = makeContext({
        data: { title: 'foo](https://evil.example)', url: 'https://example.com/page', content: '' },
      });
      await formatMarkdownStep(context);
      expect(mockSanitizeLinkText).toHaveBeenCalledWith('foo](https://evil.example)');
    });
  });

  describe('VULN-008 AI-tag injection regression', () => {
    it('tags are sanitized before interpolation (wikilink / link injection blocked)', async () => {
      const context = makeContext({
        data: { title: 'My Page', url: 'https://example.com/page', content: '' },
        sanitizedSummary: 'Summary text',
        privacyResult: {
          summary: 'Summary text',
          maskedCount: 0,
          tags: ['[[evil]]', 'x](https://evil.example)'],
        } as any,
      });

      await formatMarkdownStep(context);

      // Each tag must be passed through sanitizeForObsidian.
      expect(mockSanitize).toHaveBeenCalledWith('[[evil]]');
      expect(mockSanitize).toHaveBeenCalledWith('x](https://evil.example)');
    });
  });

  // PBI 2026-10-18-16: the step's markdown is the value saveToObsidianStep
  // passes to appendToDailyNote, so the whitespace-separated link spelling
  // must be escaped here. The real sanitizer is restored for this test
  // (the module mock above replaces sanitizeForObsidian with an identity spy).
  describe('PBI 2026-10-18-16 whitespace-separated link escape', () => {
    it('does not let the whitespace-separated [text] (url) spelling reach the note markdown', async () => {
      const actual = await vi.importActual<typeof import('../../../../utils/markdownSanitizer.js')>(
        '../../../../utils/markdownSanitizer.js',
      );
      mockSanitize.mockImplementation((text: string) => actual.sanitizeForObsidian(text));

      const context = makeContext({
        data: { title: 'Test Page', url: 'https://example.com/page', content: '' },
        sanitizedSummary: 'click [here] (https://evil.example/phish)',
      });

      const result = await formatMarkdownStep(context);

      expect(result.markdown).not.toMatch(/\[here\] \(/);
      expect(result.markdown).toContain('\\[here\\] \\(https://evil.example/phish\\)');
    });
  });

  describe('markdown 形式', () => {
    it('renders correct markdown format without tags', async () => {
      const context = makeContext({
        data: { title: 'My Page', url: 'https://example.com/page', content: '' },
        sanitizedSummary: 'Summary text',
      });

      const result = await formatMarkdownStep(context);

      // タイムスタンプ形式: - HH:MM [Title](url) or - HH:MM AM/PM [Title](url)
      expect(result.markdown).toMatch(/^- \d{1,2}:\d{2}\s*(AM|PM)?\s*\[My Page\]\(https:\/\/example\.com\/page\)/);
      // AI要約: プレフィックスなし
      expect(result.markdown).not.toContain('AI要約:');
      expect(result.markdown).toContain('Summary text');
    });

    it('renders with a tag prefix when tags exist', async () => {
      const context = makeContext({
        data: { title: 'My Page', url: 'https://example.com/page', content: '' },
        sanitizedSummary: 'Summary text',
        privacyResult: {
          summary: 'Summary text',
          maskedCount: 0,
          tags: ['IT・プログラミング', 'インフラ・ネットワーク'],
        } as any,
      });

      const result = await formatMarkdownStep(context);

      expect(result.markdown).toContain('#IT・プログラミング #インフラ・ネットワーク Summary text');
      expect(result.markdown).not.toContain('AI要約:');
    });

    it('includes the url as-is', async () => {
      const context = makeContext({
        data: { title: 'Test', url: 'https://long-domain.example.com/path?q=1#section', content: '' },
      });

      const result = await formatMarkdownStep(context);

      expect(result.markdown).toContain('https://long-domain.example.com/path?q=1#section');
    });
  });

  describe('sanitizedSummary 更新', () => {
    it('updates sanitizedSummary with the sanitized value', async () => {
      mockSanitize.mockImplementation((text: string) => `escaped_${text}`);

      const context = makeContext({
        sanitizedSummary: 'Original summary',
      });

      const result = await formatMarkdownStep(context);

      expect(result.sanitizedSummary).toBe('escaped_Original summary');
    });
  });

  describe('URL sanitization (VULN-001/004)', () => {
    it('embeds the url via sanitizeUrlForMarkdownTarget', async () => {
      mockSanitizeUrl.mockImplementation((url: string) => url.replace(/\)/g, '%29'));

      const context = makeContext({
        data: { title: 'Test', url: 'https://evil.tld/x)![beacon](https://evil.tld/exfil', content: '' },
      });

      const result = await formatMarkdownStep(context);

      expect(mockSanitizeUrl).toHaveBeenCalledWith('https://evil.tld/x)![beacon](https://evil.tld/exfil');
      // The markdown should not contain unescaped ) that could break the link syntax
      expect(result.markdown).toContain('%29');
    });

    it('sanitizeUrlForMarkdownTarget is called with the URL from data', async () => {
      const context = makeContext({
        data: { title: 'Test', url: 'https://example.com/page', content: '' },
      });

      await formatMarkdownStep(context);

      expect(mockSanitizeUrl).toHaveBeenCalledWith('https://example.com/page');
    });
  });

  describe('markdownEntryData', () => {
    it('sets raw data on context.markdownEntryData', async () => {
      const context = makeContext({
        data: { title: 'Example Page', url: 'https://example.com/page', content: '' },
        sanitizedSummary: undefined,
        privacyResult: { summary: 'A summary.', maskedCount: 0, tags: ['tech', 'news'] } as any,
      });

      const result = await formatMarkdownStep(context);

      expect(result.markdownEntryData).toBeDefined();
      expect(result.markdownEntryData?.title).toBe('Example Page');
      expect(result.markdownEntryData?.url).toBe('https://example.com/page');
      expect(result.markdownEntryData?.summary).toBe('A summary.');
      // Fix 3: tags keeps its trailing space (tagPrefix is used as-is, not .trim()ed),
      // so the entryTemplate's `{{tags}}{{summary}}` produces exactly one separating space.
      expect(result.markdownEntryData?.tags).toBe('#tech #news ');
      expect(result.markdownEntryData?.domain).toBe('example.com');
      expect(typeof result.markdownEntryData?.timestamp).toBe('string');
    });

    it('leaves existing context.markdown output unchanged for Obsidian format backward compatibility', async () => {
      const context = makeContext({
        data: { title: 'Example Page', url: 'https://example.com/page', content: '' },
        sanitizedSummary: undefined,
        privacyResult: { summary: 'A summary.', maskedCount: 0, tags: [] } as any,
      });

      const result = await formatMarkdownStep(context);

      expect(result.markdown).toMatch(/^- \d{1,2}:\d{2}\s*(AM|PM)?\s*\[Example Page\]\(https:\/\/example\.com\/page\)\n {4}- A summary\.$/);
    });

    it('falls back to an empty domain when the URL is invalid', async () => {
      const context = makeContext({
        data: { title: 'Bad URL', url: 'not-a-valid-url', content: '' },
        sanitizedSummary: 'Summary text',
      });

      const result = await formatMarkdownStep(context);

      expect(result.markdownEntryData?.domain).toBe('');
    });
  });

  describe('pipeline text priority pin (PBI-17 pre-refactor golden)', () => {
    it('pins join shape: extractedSentences joined with \\n\\n byte-equal', async () => {
      const context = makeContext({
        extractedSentences: ['SENT-A', 'SENT-B'],
        sanitizedSummary: 'sanitized',
        privacyResult: { summary: 'privacy', maskedCount: 0 } as any,
      });

      const result = await formatMarkdownStep(context);

      // The step joins with '\n\n' but the entry-markdown SSOT normalizes
      // newlines to spaces (markdownFormatter.ts), so the observable step
      // output carries the normalized form. The exact join shape is pinned
      // at the selector level (pipelineText.test.ts); delegation keeps the
      // pre-SSOT value byte-equal so these outputs cannot change.
      expect(result.markdownEntryData?.summary).toBe('SENT-A SENT-B');
      expect(result.markdown).toContain('SENT-A');
      expect(result.markdown).toContain('SENT-B');
    });

    it('pins priority: extractedSentences > sanitizedSummary > privacyResult.summary', async () => {
      const context = makeContext({
        extractedSentences: ['L0-SENT'],
        sanitizedSummary: 'sanitized',
        privacyResult: { summary: 'privacy', maskedCount: 0 } as any,
      });

      const result = await formatMarkdownStep(context);

      expect(result.markdownEntryData?.summary).toBe('L0-SENT');
    });

    it('pins golden literal byte-equal when all sources empty', async () => {
      const context = makeContext({
        extractedSentences: undefined,
        sanitizedSummary: undefined,
        privacyResult: undefined,
      });

      const result = await formatMarkdownStep(context);
      const summary = result.markdownEntryData?.summary;

      expect(summary).toBe('Summary not available.');
      expect(summary?.length).toBe(22);
      expect([...(summary ?? '')].map((c) => c.charCodeAt(0))).toEqual(
        [...'Summary not available.'].map((c) => c.charCodeAt(0)),
      );
      expect(result.markdown).toContain('Summary not available.');
    });
  });

  // PBI 2026-09-25-13: the frozen-markdown guard — when the context already
  // carries markdown (offline replay), the step must not regenerate it. A
  // regenerated body would carry a new timestamp, break the byte-identical
  // replay PUT, and let the section editor stack a duplicate.
  describe('frozen markdown guard', () => {
    it('keeps the existing markdown byte-for-byte and skips regeneration', async () => {
      const frozen = '- [Test Page](https://example.com)\n  - summary text';
      const result = await formatMarkdownStep(makeContext({ markdown: frozen }));

      expect(result.markdown).toBe(frozen);
      // The step's other outputs are not recomputed either — the context
      // passes through untouched.
      expect(result.markdownEntryData).toBeUndefined();
    });
  });
});
