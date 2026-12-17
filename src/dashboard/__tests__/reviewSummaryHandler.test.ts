// @vitest-environment wasm-quickjs-dom
/**
 * reviewSummaryHandler.test.ts
 *
 * Moved here from dashboard.test.ts with PBI-24: those tests went through
 * handleGenerateWeeklySummary / handleGenerateMonthlySummary, which were
 * three-line shells that looked up two elements and delegated. Now that the
 * shells live inside generalSettingsPanel as private helpers, the behaviour
 * they covered is tested against generateReviewSummary directly.
 */
import { describe, it, expect, vi, beforeEach, expectTypeOf } from 'vitest';
import {
  generateReviewSummary,
  isKnownReviewSummaryReason,
  REASON_MESSAGES,
} from '../reviewSummaryHandler.js';
import { logWarn } from '../../utils/logger/api.js';
import type { ReviewSummaryResultReason } from '../../messaging/types.js';

// The unknown-reason diagnostic goes through the structured logger seam
// (direct console calls are lint-banned in src/). Mocked here so the
// "logged exactly once" assertions below stay free of storage side effects.
vi.mock('../../utils/logger/api.js', () => ({ logWarn: vi.fn() }));

function setupDom(): { button: HTMLButtonElement; statusElement: HTMLElement } {
  document.body.innerHTML = `
    <button id="generateSummaryBtn"></button>
    <div id="reviewSummaryStatus"></div>
  `;
  return {
    button: document.getElementById('generateSummaryBtn') as HTMLButtonElement,
    statusElement: document.getElementById('reviewSummaryStatus') as HTMLElement,
  };
}

function givenResponse(response: unknown): ReturnType<typeof vi.fn> {
  const sendMessage = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('chrome', {
    ...chrome,
    runtime: { sendMessage },
    i18n: { getMessage: vi.fn(() => '') },
  });
  return sendMessage;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('generateReviewSummary', () => {
  it('sends GENERATE_REVIEW_SUMMARY with periodType weekly', async () => {
    const { button, statusElement } = setupDom();
    const sendMessage = givenResponse({ success: true, generated: true, reason: 'generated' });

    await generateReviewSummary({ button, statusElement, periodType: 'weekly' });

    expect(sendMessage).toHaveBeenCalledWith(expect.objectContaining({
      type: 'GENERATE_REVIEW_SUMMARY',
      payload: { periodType: 'weekly' },
    }));
    expect(statusElement.className).toBe('success');
  });

  it('sends GENERATE_REVIEW_SUMMARY with periodType monthly', async () => {
    const { button, statusElement } = setupDom();
    const sendMessage = givenResponse({ success: true, generated: true, reason: 'generated' });

    await generateReviewSummary({ button, statusElement, periodType: 'monthly' });

    expect(sendMessage).toHaveBeenCalledWith(expect.objectContaining({
      type: 'GENERATE_REVIEW_SUMMARY',
      payload: { periodType: 'monthly' },
    }));
    expect(statusElement.className).toBe('success');
  });

  it('shows info status when no entries were found', async () => {
    const { button, statusElement } = setupDom();
    givenResponse({ success: true, generated: false, reason: 'no-history' });

    await generateReviewSummary({ button, statusElement, periodType: 'weekly' });

    expect(statusElement.className).toBe('info');
  });

  it('shows error status when the service worker call fails', async () => {
    const { button, statusElement } = setupDom();
    givenResponse({ success: false, error: 'SQLite query failed' });

    await generateReviewSummary({ button, statusElement, periodType: 'weekly' });

    expect(statusElement.className).toBe('error');
  });

  it('re-enables the button even when the call fails', async () => {
    const { button, statusElement } = setupDom();
    givenResponse({ success: false });

    await generateReviewSummary({ button, statusElement, periodType: 'weekly' });

    expect(button.disabled).toBe(false);
  });

  it('does nothing when the elements are missing', async () => {
    const sendMessage = givenResponse({ success: true, generated: true, reason: 'generated' });

    await generateReviewSummary({ button: null, statusElement: null, periodType: 'weekly' });

    expect(sendMessage).not.toHaveBeenCalled();
  });

  // PBI 2026-12-09-03: each wire reason renders its own message instead of a
  // blanket "no history". chrome.i18n.getMessage is stubbed to '' here, so the
  // assertion pins the English fallback text per reason.
  describe.each([
    { reason: 'disabled', text: 'Turn it on to generate a summary', className: 'info' },
    { reason: 'no-consent', text: 'Privacy consent is missing', className: 'info' },
    { reason: 'already-generated', text: 'already generated', className: 'info' },
    { reason: 'no-history', text: 'No history for the target period', className: 'info' },
    { reason: 'query-failed', text: 'Failed to read history', className: 'error' },
    { reason: 'ai-failed', text: 'AI summarization failed', className: 'error' },
    { reason: 'download-failed', text: 'Failed to save the summary file', className: 'error' },
  ] as const)('reason $reason', ({ reason, text, className }) => {
    it(`shows the ${reason} message`, async () => {
      const { statusElement } = setupDom();
      givenResponse({ success: true, generated: false, reason });

      await generateReviewSummary({
        button: document.getElementById('generateSummaryBtn') as HTMLButtonElement,
        statusElement,
        periodType: 'weekly',
      });

      expect(statusElement.textContent).toContain(text);
      expect(statusElement.className).toBe(className);
    });
  });

  // PBI 2026-12-18-04: an unknown reason is no longer reported as "no history".
  // A reason this build does not know means a newer (or older) service worker
  // disagrees with the dashboard's vocabulary, so the generic failure text is
  // the honest display and the value is kept for diagnosis.
  it('falls back to the generic failure text for an unknown reason and logs it once', async () => {
    const { statusElement } = setupDom();
    givenResponse({ success: true, generated: false, reason: 'something-new' });

    await generateReviewSummary({
      button: document.getElementById('generateSummaryBtn') as HTMLButtonElement,
      statusElement,
      periodType: 'weekly',
    });

    expect(statusElement.textContent).toContain('Failed to generate summary');
    expect(statusElement.className).toBe('error');
    expect(logWarn).toHaveBeenCalledTimes(1);
    expect(logWarn).toHaveBeenCalledWith('Unknown review summary reason from the service worker', {
      reason: 'something-new',
      generated: false,
    });
  });

  it('treats an unknown reason together with generated: true as generated (old service worker)', async () => {
    const { statusElement } = setupDom();
    givenResponse({ success: true, generated: true, reason: 'something-new' });

    await generateReviewSummary({
      button: document.getElementById('generateSummaryBtn') as HTMLButtonElement,
      statusElement,
      periodType: 'weekly',
    });

    expect(statusElement.textContent).toContain('Summary generated');
    expect(statusElement.className).toBe('success');
    // Compatibility keeps the success rendering, but the value is still logged.
    expect(logWarn).toHaveBeenCalledTimes(1);
  });

  it('falls back to the generic failure text when neither reason nor generated arrives', async () => {
    const { statusElement } = setupDom();
    givenResponse({ success: true, generated: false });

    await generateReviewSummary({
      button: document.getElementById('generateSummaryBtn') as HTMLButtonElement,
      statusElement,
      periodType: 'weekly',
    });

    expect(statusElement.textContent).toContain('Failed to generate summary');
    expect(statusElement.className).toBe('error');
    // No reason came over the wire, so there is nothing to diagnose.
    expect(logWarn).not.toHaveBeenCalled();
  });

  it('does not log anything for a known reason', async () => {
    const { statusElement } = setupDom();
    givenResponse({ success: true, generated: false, reason: 'query-failed' });

    await generateReviewSummary({
      button: document.getElementById('generateSummaryBtn') as HTMLButtonElement,
      statusElement,
      periodType: 'weekly',
    });

    expect(logWarn).not.toHaveBeenCalled();
  });

  it('treats a reason-less generated response as generated (old service worker)', async () => {
    const { statusElement } = setupDom();
    givenResponse({ success: true, generated: true });

    await generateReviewSummary({
      button: document.getElementById('generateSummaryBtn') as HTMLButtonElement,
      statusElement,
      periodType: 'weekly',
    });

    expect(statusElement.textContent).toContain('Summary generated');
    expect(statusElement.className).toBe('success');
  });
});

// PBI 2026-12-18-04: REASON_MESSAGES is the only reason table. These tests
// keep its key set tied to the wire union so a new reason cannot reach the
// dashboard with no row (or a row with no reason) unnoticed.
describe('REASON_MESSAGES', () => {
  // eslint-disable-next-line vitest/expect-expect -- the expectTypeOf below IS the assertion (compile-time check; the rule does not count it)
  it('keeps the table key set identical to the wire reason union', () => {
    expectTypeOf<keyof typeof REASON_MESSAGES>().toEqualTypeOf<ReviewSummaryResultReason>();
  });

  it('recognizes every table key and rejects a reason with no row', () => {
    for (const reason of Object.keys(REASON_MESSAGES)) {
      expect(isKnownReviewSummaryReason(reason)).toBe(true);
    }
    expect(isKnownReviewSummaryReason('something-new')).toBe(false);
  });

  it('gives every row a message key, a fallback, and a renderable severity', () => {
    for (const row of Object.values(REASON_MESSAGES)) {
      expect(row.key).not.toBe('');
      expect(row.fallback).not.toBe('');
      expect(['success', 'info', 'error']).toContain(row.severity);
    }
  });
});
