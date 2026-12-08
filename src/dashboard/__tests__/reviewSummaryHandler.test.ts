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
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generateReviewSummary } from '../reviewSummaryHandler.js';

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

  it('falls back to the legacy no-history text for an unknown reason', async () => {
    const { statusElement } = setupDom();
    givenResponse({ success: true, generated: false, reason: 'something-new' });

    await generateReviewSummary({
      button: document.getElementById('generateSummaryBtn') as HTMLButtonElement,
      statusElement,
      periodType: 'weekly',
    });

    expect(statusElement.textContent).toContain('No history for the target period');
    expect(statusElement.className).toBe('info');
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
