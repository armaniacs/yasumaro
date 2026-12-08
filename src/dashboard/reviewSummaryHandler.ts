/**
 * reviewSummaryHandler.ts
 * Period-agnostic review summary generation handler.
 *
 * Replaces the near-identical handleGenerateWeeklySummary and
 * handleGenerateMonthlySummary in dashboard.ts.
 */

import { messageTransport } from '../messaging/messageTransport.js';
import { getMessageOr } from '../utils/i18n.js';
import type { ReviewSummaryResultReason } from '../messaging/types.js';

export interface GenerateReviewSummaryOptions {
  /** Button element to disable during generation. */
  button: HTMLButtonElement | null;
  /** Status element to update with progress/result. */
  statusElement: HTMLElement | null;
  /** 'weekly' or 'monthly'. */
  periodType: 'weekly' | 'monthly';
}

/**
 * Wire reasons the service worker can report (PBI 2026-12-09-03). An unknown
 * or missing reason falls back to the legacy blanket "no history" text so an
 * older service worker response still renders.
 */
const KNOWN_REASONS: ReadonlySet<string> = new Set<string>([
  'generated',
  'disabled',
  'no-consent',
  'already-generated',
  'no-history',
  'query-failed',
  'ai-failed',
  'download-failed',
]);

/** Reason → locale message key + English fallback shown by the dashboard. */
const REASON_MESSAGES: Record<ReviewSummaryResultReason, { key: string; fallback: string }> = {
  generated: { key: 'reviewSummaryGenerated', fallback: 'Summary generated.' },
  disabled: {
    key: 'reviewSummaryReasonDisabled',
    fallback: 'Review summary is turned off. Turn it on to generate a summary.',
  },
  'no-consent': {
    key: 'reviewSummaryReasonNoConsent',
    fallback: 'Privacy consent is missing. Grant consent to generate the summary.',
  },
  'already-generated': {
    key: 'reviewSummaryReasonAlreadyGenerated',
    fallback: 'This period was already generated.',
  },
  'no-history': { key: 'reviewSummaryReasonNoHistory', fallback: 'No history for the target period.' },
  'query-failed': {
    key: 'reviewSummaryReasonQueryFailed',
    fallback: 'Failed to read history for the target period. Try again.',
  },
  'ai-failed': {
    key: 'reviewSummaryReasonAiFailed',
    fallback: 'AI summarization failed, so nothing was saved. Press the button again to retry.',
  },
  'download-failed': {
    key: 'reviewSummaryReasonDownloadFailed',
    fallback: 'Failed to save the summary file. Try again.',
  },
};

/** Genuine failures render as errors; benign skips render as info. */
const ERROR_REASONS: ReadonlySet<string> = new Set<string>(['query-failed', 'ai-failed', 'download-failed']);

/**
 * Request the service worker to generate a review summary for the given period.
 * Handles button/status UI updates around the message round-trip.
 */
export async function generateReviewSummary(options: GenerateReviewSummaryOptions): Promise<void> {
  const { button, statusElement, periodType } = options;

  if (!button || !statusElement) return;

  button.disabled = true;
  statusElement.textContent = getMessageOr('testingConnection', '生成中...');
  statusElement.className = '';

  try {
    const response = await messageTransport.send({
      type: 'GENERATE_REVIEW_SUMMARY',
      payload: { periodType },
    }) as { success: boolean; generated?: boolean; reason?: string };

    if (!response.success) throw new Error('GENERATE_REVIEW_SUMMARY failed');

    const reason: ReviewSummaryResultReason =
      response.reason !== undefined && KNOWN_REASONS.has(response.reason)
        ? (response.reason as ReviewSummaryResultReason)
        : response.generated === true
          ? 'generated'
          : 'no-history';
    const message = REASON_MESSAGES[reason];
    statusElement.textContent = getMessageOr(message.key, message.fallback);
    if (reason === 'generated') {
      statusElement.className = 'success';
    } else {
      statusElement.className = ERROR_REASONS.has(reason) ? 'error' : 'info';
    }
  } catch (_e) {
    statusElement.textContent = getMessageOr('reviewSummaryFailed', 'Failed to generate summary.');
    statusElement.className = 'error';
  } finally {
    button.disabled = false;
  }
}
