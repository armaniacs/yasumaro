/**
 * reviewSummaryHandler.ts
 * Period-agnostic review summary generation handler.
 *
 * Replaces the near-identical handleGenerateWeeklySummary and
 * handleGenerateMonthlySummary in dashboard.ts.
 */

import { messageTransport } from '../messaging/messageTransport.js';
import { getMessageOr } from '../utils/i18n.js';
import { logWarn } from '../utils/logger/api.js';
import type { ResponseForType, ReviewSummaryResultReason } from '../messaging/types.js';

export interface GenerateReviewSummaryOptions {
  /** Button element to disable during generation. */
  button: HTMLButtonElement | null;
  /** Status element to update with progress/result. */
  statusElement: HTMLElement | null;
  /** 'weekly' or 'monthly'. */
  periodType: 'weekly' | 'monthly';
}

/** How a reason renders: a real generation, a benign skip, or a failure. */
export type ReviewSummarySeverity = 'success' | 'info' | 'error';

/** One row of the dashboard's reason vocabulary. */
export interface ReviewSummaryMessageRow {
  /** Locale message key. */
  readonly key: string;
  /** English fallback used when the locale has no entry. */
  readonly fallback: string;
  /** Class name written to the status element. */
  readonly severity: ReviewSummarySeverity;
}

/**
 * The dashboard's single reason table (PBI 2026-12-18-04). It replaced the
 * former KNOWN_REASONS / ERROR_REASONS hand-written sets, so a reason now has
 * exactly one place to be declared.
 *
 * The `satisfies` clause pins the key set to `ReviewSummaryResultReason` in
 * both directions: a new wire reason without a row, or a row the contract does
 * not have, fails `npm run type-check` instead of misrendering at runtime.
 */
export const REASON_MESSAGES = {
  generated: { key: 'reviewSummaryGenerated', fallback: 'Summary generated.', severity: 'success' },
  disabled: {
    key: 'reviewSummaryReasonDisabled',
    fallback: 'Review summary is turned off. Turn it on to generate a summary.',
    severity: 'info',
  },
  'no-consent': {
    key: 'reviewSummaryReasonNoConsent',
    fallback: 'Privacy consent is missing. Grant consent to generate the summary.',
    severity: 'info',
  },
  'already-generated': {
    key: 'reviewSummaryReasonAlreadyGenerated',
    fallback: 'This period was already generated.',
    severity: 'info',
  },
  'no-history': {
    key: 'reviewSummaryReasonNoHistory',
    fallback: 'No history for the target period.',
    severity: 'info',
  },
  'query-failed': {
    key: 'reviewSummaryReasonQueryFailed',
    fallback: 'Failed to read history for the target period. Try again.',
    severity: 'error',
  },
  'ai-failed': {
    key: 'reviewSummaryReasonAiFailed',
    fallback: 'AI summarization failed, so nothing was saved. Press the button again to retry.',
    severity: 'error',
  },
  'download-failed': {
    key: 'reviewSummaryReasonDownloadFailed',
    fallback: 'Failed to save the summary file. Try again.',
    severity: 'error',
  },
} as const satisfies Record<ReviewSummaryResultReason, ReviewSummaryMessageRow>;

/**
 * Row used when no usable reason arrived (PBI 2026-12-18-04). A reason this
 * build does not know used to render as "no history", which told users a real
 * failure was a benign skip; the generic failure key is the honest answer and
 * already exists in both locales.
 */
const GENERIC_FAILURE_ROW: ReviewSummaryMessageRow = {
  key: 'reviewSummaryFailed',
  fallback: 'Failed to generate summary.',
  severity: 'error',
};

/**
 * Table keys as a lookup set. `Object.keys` returns `string[]`, so the set
 * stays string-typed and the union narrowing lives in one place below.
 */
const KNOWN_REASONS: ReadonlySet<string> = new Set<string>(Object.keys(REASON_MESSAGES));

/**
 * Narrow a wire string to a table key. This is the only place a plain string
 * becomes a `ReviewSummaryResultReason`: the set is built from the table keys,
 * and the table is pinned to the union by its `satisfies` clause, so no value
 * of the union is re-spelled here.
 */
export function isKnownReviewSummaryReason(reason: string): reason is ReviewSummaryResultReason {
  return KNOWN_REASONS.has(reason);
}

/** The GENERATE_REVIEW_SUMMARY wire contract, owned by src/messaging/types.ts. */
type GenerateReviewSummaryResponse = ResponseForType<'GENERATE_REVIEW_SUMMARY'>;

/**
 * The same contract read defensively: an older service worker may answer
 * without `reason`, or with a reason this build does not know, so only that
 * field is widened. Restating the rest of the shape by hand would let the wire
 * contract drift away from the dashboard silently.
 */
type ReviewSummaryWireResponse = Omit<GenerateReviewSummaryResponse, 'reason'> & {
  reason?: string | undefined;
};

/**
 * Pick the row to render and, when the wire sent a reason this build does not
 * know, report the value so the next vocabulary change is diagnosable.
 */
function selectReasonRow(response: ReviewSummaryWireResponse): {
  row: ReviewSummaryMessageRow;
  unknownReason: string | null;
} {
  const reason = response.reason;
  if (reason !== undefined) {
    if (isKnownReviewSummaryReason(reason)) return { row: REASON_MESSAGES[reason], unknownReason: null };
    // Unknown reason: still honour `generated` (old service worker without a
    // vocabulary) before falling back to the generic failure row.
    return {
      row: response.generated === true ? REASON_MESSAGES.generated : GENERIC_FAILURE_ROW,
      unknownReason: reason,
    };
  }
  // No reason at all: the legacy contract only sent `generated`.
  return {
    row: response.generated === true ? REASON_MESSAGES.generated : GENERIC_FAILURE_ROW,
    unknownReason: null,
  };
}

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
    const response = (await messageTransport.send({
      type: 'GENERATE_REVIEW_SUMMARY',
      payload: { periodType },
    })) as ReviewSummaryWireResponse;

    if (!response.success) throw new Error('GENERATE_REVIEW_SUMMARY failed');

    const { row, unknownReason } = selectReasonRow(response);
    statusElement.textContent = getMessageOr(row.key, row.fallback);
    statusElement.className = row.severity;

    if (unknownReason !== null) {
      // Diagnostic only, and deliberately not awaited: a logger failure must
      // never change what the user sees. The structured seam (logWarn) mirrors
      // to console.warn in development; direct console calls are lint-banned.
      void logWarn('Unknown review summary reason from the service worker', {
        reason: unknownReason,
        generated: response.generated === true,
      });
    }
  } catch (_e) {
    statusElement.textContent = getMessageOr(GENERIC_FAILURE_ROW.key, GENERIC_FAILURE_ROW.fallback);
    statusElement.className = GENERIC_FAILURE_ROW.severity;
  } finally {
    button.disabled = false;
  }
}
