/**
 * RecordingResultBuilder
 * Builds RecordingResult from pipeline context.
 *
 * Extracted from RecordingPipeline (PBI-2026-08-17-10) to separate
 * result construction from orchestration logic.
 */

import { NotificationHelper } from '../notificationHelper.js';
import { getMessageOr } from '../../utils/i18n.js';
import { obsidianConflictOptions, obsidianConflictRegenerateOptions, obsidianSaveOptions, excludedRecordOptions, recordingErrorOptions } from '../notificationPolicy.js';
import { pickDefined } from '../../utils/objectUtils.js';
import type { RecordingContext } from './types.js';
import type { RecordingResult } from '../../messaging/types.js';
import { PrivatePageError } from './steps/checkPrivacyHeadersStep.js';

/**
 * Build result for private page detection
 */
export function buildPrivatePageResult(context: RecordingContext, error: PrivatePageError): RecordingResult {
  return {
    success: false,
    error: error.message,
    title: context.data.title,
    url: context.data.url,
    ...pickDefined({
      reason: error.reason,
      confirmationRequired: error.confirmationRequired,
      headerValue: error.headerValue,
    }),
  };
}

/**
 * Build error result. Pure result construction — no logging, pending, or
 * chrome.notifications side effects. The outcome policy
 * (`recordingOutcome.decideStepOutcome`) owns those; callers must route
 * failures through it instead of calling this builder directly.
 */
export function buildErrorResult(context: RecordingContext, error: Error): RecordingResult {
  return {
    success: false,
    error: error.message,
    title: context.data.title,
    url: context.data.url
  };
}

/**
 * Show a notification for a pipeline error. Wired as the default notifier
 * adapter in `recordingOutcome.defaultOutcomeAdapters`; the outcome policy
 * calls it after the error result is built.
 */
export function notifyRecordingError(title: string, errorMessage: string): void {
  NotificationHelper.show(recordingErrorOptions({ title, errorMessage, resolve: getMessageOr }));
}

/**
 * Build final success result. Pure result construction — the non-fatal error
 * summary log and the obsidian_sync recovery registration live in the outcome
 * policy (`recordingOutcome.finalizeSuccess`); callers must route through it.
 */
export function buildResult(context: RecordingContext): RecordingResult {
  const { data, privacyResult, aiDuration } = context;

  return {
    success: true,
    title: data.title,
    url: data.url,
    // PBI 2026-09-22-04 follow-up: explicit AI-success signal for the
    // regenerate gate. Defaults to true so legacy paths that never ran the
    // privacy AI step keep their historical success semantics.
    aiSucceeded: context.privacyResult?.aiSucceeded ?? true,
    ...(context.privacyResult?.attemptedProviders !== undefined
      ? { attemptedProviders: context.privacyResult.attemptedProviders }
      : {}),
    ...(context.privacyResult?.slotFailures !== undefined
      ? { slotFailures: context.privacyResult.slotFailures }
      : {}),
    ...pickDefined({
      summary: privacyResult?.summary,
      maskedCount: privacyResult?.maskedCount,
      tags: privacyResult?.tags,
      sentTokens: privacyResult?.sentTokens,
      receivedTokens: privacyResult?.receivedTokens,
      originalTokens: privacyResult?.originalTokens,
      cleansedTokens: privacyResult?.cleansedTokens,
      aiDuration,
      aiProvider: privacyResult?.providerName,
      obsidianDuration: context.obsidianDuration,
      localMarkdownDuration: context.localMarkdownDuration,
    }),
  };
}

/**
 * Send success notification when Obsidian save succeeded.
 * Wired as the default notifier adapter in
 * `recordingOutcome.defaultOutcomeAdapters`.
 */
export function notifyObsidianSaveSuccess(title: string): void {
  NotificationHelper.show(
    obsidianSaveOptions({
      title,
      resolve: getMessageOr,
      iconUrl: NotificationHelper.getIconUrl(),
    }),
  );
}

/**
 * Show an exclusion-block notice: the page matched an exclusion setting, so
 * it was not recorded and never sent to AI. Wired as the default
 * `notifyExclusionBlocked` adapter in `recordingOutcome.defaultOutcomeAdapters`.
 * The reason label (not the raw error code) and the popup "record anyway"
 * guidance travel in the body; the title is sanitized inside the policy row.
 */
export function notifyExclusionBlocked(pageTitle: string, reasonLabel: string): void {
  NotificationHelper.show(
    excludedRecordOptions({
      pageTitle,
      reasonLabel,
      resolve: getMessageOr,
      iconUrl: NotificationHelper.getIconUrl(),
    }),
  );
}

/**
 * Send the conflict notice when an Obsidian 412 persists after the single
 * rewrite (PBI 2026-11-24-05). Wired as the default `notifyObsidianConflict`
 * adapter in `recordingOutcome.defaultOutcomeAdapters`. The title is
 * sanitized inside the policy row; no note body, ETag, or API key travels.
 *
 * PBI 2026-11-24-16: a regenerate record registers no pending page, so its
 * notice uses the regenerate body that never points at the pending list.
 */
export function notifyObsidianConflict(title: string, options?: { regenerate?: boolean }): void {
  NotificationHelper.show(
    options?.regenerate === true
      ? obsidianConflictRegenerateOptions({
        pageTitle: title,
        resolve: getMessageOr,
        iconUrl: NotificationHelper.getIconUrl(),
      })
      : obsidianConflictOptions({
        pageTitle: title,
        resolve: getMessageOr,
        iconUrl: NotificationHelper.getIconUrl(),
      }),
  );
}
