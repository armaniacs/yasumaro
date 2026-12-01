/**
 * offlineQueueProcessor.ts
 * Retries queued offline-network jobs (obsidian_sync / ai_summary) on the
 * yasumaro-offline-network-retry alarm. Extracted from service-worker.ts
 * as part of the God File split (PBI-29).
 *
 * PBI 2026-09-25-12: a job dropped as a terminal failure (3 retries used up
 * or TTL expired) is handed to a pending page — the sole remaining recovery
 * owner — before the queue forgets it, and the pending-recovery notice is
 * sent exactly once at that handover.
 */
import type { OfflineJob } from './offlineNetworkQueue.js';
import type { RecordingData } from '../../messaging/types.js';
import { pickDefined } from '../../utils/objectUtils.js';
import { ErrorCode } from '../../utils/logger/types.js';
import { logError, logWarn } from '../../utils/logger/api.js';
import { errorMessage } from '../../utils/errorUtils.js';
import { getMessageOr } from '../../utils/i18n.js';
import { resolveFailure } from '../../utils/failureTaxonomy.js';
import { isPreconditionConflict } from '../../utils/obsidianConditionalWrite.js';
import { addPendingPage, PENDING_MAX_TTL_MS } from '../../utils/pendingStorage.js';
import { claimRecoveryOwner, releaseRecoveryOwner } from '../../utils/recoveryClaimStore.js';
import { notifyRecordingError } from '../pipeline/resultBuilder.js';
import { buildOfflineRetryRequest, type OfflineJobPayload } from '../recordRequestBuilder.js';

// Pending-recovery handover TTL — the same PENDING_MAX_TTL_MS the outcome
// policy (recordingOutcome) and the pending_pages clamp assign, by one shared
// constant instead of a per-file copy (PBI 04).
const HANDOVER_PENDING_TTL_MS = PENDING_MAX_TTL_MS;

interface OfflineNetworkQueueLike {
    retryAll(
        handler: (job: OfflineJob) => Promise<boolean>,
        onDropped?: (job: OfflineJob, reason: 'max-retries' | 'ttl') => Promise<void> | void
    ): Promise<void>;
    /**
     * Offset the retry increment the queue applies to a `false` handler
     * result when that `false` was not a send failure. The queue owns the
     * increment, so the compensation lives there too — never as a raw
     * `retryCount -= 1` at the call site.
     */
    offsetNonFailureResult(job: OfflineJob): void;
}

interface RecordingPipelineLike {
    record(data: RecordingData): Promise<{ success: boolean; skipped?: boolean }>;
    retryObsidianWrite(job: { title: string; url: string; summary: string; tags?: string[] }): Promise<boolean>;
}

/**
 * Terminal-failure seam (PBI 2026-09-25-12): records a pending page for the
 * dropped job and notifies the user exactly once. Injectable so tests can
 * observe the handover without chrome.storage / notifications.
 */
export interface TerminalFailureHandler {
    handOver(job: OfflineJob): Promise<void>;
}

/**
 * Conflict marker (PBI 2026-11-24-16): set when an obsidian_sync retry fails
 * with a 412 that persisted after the single rewrite. Stored on the job
 * itself so it survives the queue persistence between the failing cycle and
 * the terminal-handover cycle.
 */
interface ConflictMarkedJob {
    obsidianConflict?: boolean | undefined;
}

function markObsidianConflict(job: OfflineJob, error: unknown): void {
    if (!isPreconditionConflict(resolveFailure(error))) return;
    (job as OfflineJob & ConflictMarkedJob).obsidianConflict = true;
}

function isConflictHandover(job: OfflineJob): boolean {
    return (job as OfflineJob & ConflictMarkedJob).obsidianConflict === true;
}

function createProdTerminalFailureHandler(
    notifyError: (title: string, message: string) => void,
): TerminalFailureHandler {
    return {
    async handOver(job: OfflineJob): Promise<void> {
        const payload = job.payload as OfflineJobPayload;
        // Without a URL there is nothing a pending page could recover.
        if (!payload.url) {
            logWarn('Offline terminal-failure handover skipped: payload has no URL', { type: job.type }, undefined, 'service-worker');
            return;
        }
        await addPendingPage({
            url: payload.url,
            title: payload.title,
            timestamp: Date.now(),
            reason: job.type === 'obsidian_sync'
                ? (isConflictHandover(job) ? 'obsidian-write-conflict' : 'obsidian-write-failed')
                : 'pipeline-error',
            errorMessage: 'Offline retry exhausted (max 3 attempts)',
            expiry: Date.now() + HANDOVER_PENDING_TTL_MS,
        });
        notifyError(
            payload.title || payload.url,
            getMessageOr('pendingRecoveryReady', 'Automatic retries were exhausted. You can re-run this recording from the pending pages list.')
        );
    },
    };
}

export interface OfflineQueueProcessorDeps {
    offlineNetworkQueue: OfflineNetworkQueueLike;
    recordingPipeline: RecordingPipelineLike;
    /**
     * Re-read consent at execution time (PBI 2026-10-19-10).
     *
     * Admission-time consent does not license a replay: withdrawal does not purge
     * the queue, so a job queued while consented would otherwise send the stored
     * summary/content to the AI provider or Obsidian afterwards. Wired from the
     * composition's consent seam (`hasPrivacyConsent`), never read here directly.
     */
    isConsentGranted: () => Promise<boolean>;
    terminalFailureHandler?: TerminalFailureHandler;
    /**
     * User-notification seam. Defaults to the outcome policy's notifier
     * adapter (resultBuilder's notifyRecordingError) so the chrome
     * notification side effect stays injectable in tests — the direct import
     * used to hard-wire it here.
     */
    notifyError?: (title: string, message: string) => void;
}

export function createOfflineQueueProcessor(deps: OfflineQueueProcessorDeps): () => Promise<void> {
    const notifyError = deps.notifyError ?? ((title, message) => notifyRecordingError(title, message));
    const terminalFailureHandler = deps.terminalFailureHandler ?? createProdTerminalFailureHandler(notifyError);
    return async function processOfflineNetworkQueue(): Promise<void> {
        // PBI 2026-10-19-10: skip the whole cycle, not one job at a time. The
        // queue contract counts a `false` handler result as a send failure and
        // burns a retry (three strikes ≈ 15 minutes, then a "retries exhausted"
        // recovery notification), and a per-job skip would also let withheld
        // jobs consume MAX_JOBS_PER_CYCLE and starve consented ones. Leaving the
        // queue untouched keeps the jobs for a re-granted consent.
        if (!(await deps.isConsentGranted())) {
            logWarn('Offline retry skipped: privacy consent not granted', {}, undefined, 'service-worker');
            return;
        }
        await deps.offlineNetworkQueue.retryAll(async (job: OfflineJob) => {
            // PBI 2026-09-12-11: the payload shape is owned by the shared
            // field table (OfflineJobPayload) — no third spelling here.
            const payload = job.payload as OfflineJobPayload;

            // PBI 2026-09-25-12: the offline job is the recovery owner — take
            // the durable claim so a concurrent manual re-run cannot start the
            // same recording twice. Failed claim = someone else owns it now.
            if (!(await claimRecoveryOwner(payload.url, 'offline-queue'))) {
                logWarn('Offline retry skipped: recovery claim held by another owner', { url: payload.url }, undefined, 'service-worker');
                // PBI 2026-11-08-07(4): a contested claim is not a send
                // failure — the other owner is running the same recording
                // right now. The queue counts every `false` handler result as
                // a failure and burns a retry, so returning `false` as-is
                // would drive a merely contended job to max-retries
                // exhaustion and a spurious terminal handover ("retries
                // exhausted" notice for a job that was never attempted).
                // Offset that increment through the queue-owned API, keeping
                // the job for the next cycle without spending budget (the net
                // effect is zero; only the post-increment value is persisted).
                deps.offlineNetworkQueue.offsetNonFailureResult(job);
                return false;
            }
            try {
                return await processJob(job, payload);
            } finally {
                await releaseRecoveryOwner(payload.url, 'offline-queue');
            }
        }, (job) => terminalFailureHandler.handOver(job));
    };

    async function processJob(job: OfflineJob, payload: OfflineJobPayload): Promise<boolean> {
        // obsidian_sync jobs mean the AI summary already succeeded and only the
        // Obsidian append failed — retry that write only, without re-calling the
        // AI provider. Jobs queued before this field existed (or with a missing
        // summary) fall through to the full pipeline for backward compatibility.
        if (job.type === 'obsidian_sync' && payload.summary) {
            try {
                return await deps.recordingPipeline.retryObsidianWrite({
                    title: payload.title,
                    url: payload.url,
                    summary: payload.summary,
                    // PBI 2026-09-25-13: the frozen markdown rides along so the
                    // replay PUTs the byte-identical body. Absent on legacy
                    // payloads — those regenerate as before.
                    ...pickDefined({ markdown: payload.markdown }),
                    ...pickDefined({ tags: payload.tags }),
                });
            } catch (error) {
                // PBI 2026-11-24-16: remember a persisted 412 so the terminal
                // handover keeps the conflict reason instead of forcing the
                // generic write-failed reason. Only the marker travels — no
                // note body, ETag, or API key.
                markObsidianConflict(job, error);
                // Poison jobs must be distinguishable from transient
                // failures in telemetry (PBI 2026-09-12-04).
                logWarn('Offline obsidian_sync retry failed', { url: payload.url, error: errorMessage(error) }, undefined, 'service-worker');
                return false;
            }
        }

        try {
            // PBI 2026-09-12-11: rebuild through the shared field table so
            // the retry cannot drop fields the enqueue packed.
            const result = await deps.recordingPipeline.record(buildOfflineRetryRequest(payload));
            return result.success && !result.skipped;
        } catch (error) {
            logError('Offline full-pipeline retry failed', { cause: error, url: payload.url }, ErrorCode.INTERNAL_ERROR, 'service-worker');
            return false;
        }
    }
}
