import { LogType } from '../../utils/logger/types.js';
import { addLog } from '../../utils/logger/core.js';
import { errorMessage } from '../../utils/errorUtils.js';
import { backoffDelayMs } from '../../utils/backoff.js';
import {
  ErrorStrategy,
  StepFailureError,
  decideRecoveryOwner,
  type RecordingContext,
  type PipelineStep,
  type StepDeps,
  type OfflineJobKind,
} from './types.js';
import type { OfflineNetworkQueue } from '../queue/offlineNetworkQueue.js';
import { RetryPolicy, defaultRetryPolicy } from './retryPolicy.js';
import { resolveFailure, type FailureKindValue } from '../../utils/failureTaxonomy.js';
import { extractOfflinePayload } from '../recordRequestBuilder.js';

/** Injectable clock seam for the retry backoff. Defaults to the real timer. */
export type StepDelayFn = (ms: number) => Promise<void>;

const realDelay: StepDelayFn = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Executes pipeline steps with retry and offline-queue fallback.
 *
 * Extracted from RecordingPipeline to isolate retry/backoff and offline
 * enqueue logic. The steps table and outer orchestration remain in
 * RecordingPipeline.
 */
export class StepExecutor {
  constructor(
    private offlineNetworkQueue: OfflineNetworkQueue | null,
    private retryPolicy: RetryPolicy = defaultRetryPolicy,
    private delay: StepDelayFn = realDelay
  ) {}

  async executeWithStrategy(
    step: PipelineStep,
    context: RecordingContext,
    deps: StepDeps
  ): Promise<RecordingContext> {
    let retries = 0;

    while (true) {
      try {
        return await step.execute(context, deps);
      } catch (error) {
        if (step.errorStrategy === ErrorStrategy.RETRY && retries < (step.maxRetries || 0)) {
          retries++;
          // retries は 1-origin の legacy 系列再現のため -1 しない（parity テストで pin）。
          const delayMs = backoffDelayMs(retries, { baseMs: 1000, maxMs: 5000 });
          addLog(LogType.INFO, `Retrying step ${step.name} (attempt ${retries}/${step.maxRetries})`, {
            delayMs,
            url: context.data.url,
            traceId: context.traceId
          });
          await this.delay(delayMs);
          continue;
        }

        // One normalization for both failure carriers: a step that throws and a
        // step whose result summary carries `failure` answer the same question
        // here, so the retry decision below never reads a message.
        const failure = resolveFailure(error);

        if (this.offlineNetworkQueue && step.offlineRetry && this.retryPolicy.shouldEnqueueForOffline(error)) {
          // PBI 2026-09-25-12 / 2026-10-16-04: the enqueue result travels in
          // a typed StepFailureError carrier — the original error is never
          // mutated, and decideStepOutcome resolves the sole recovery owner
          // from the carrier's `enqueued` field. Orchestrator/SavePhase
          // forward the thrown value opaquely.
          const enqueued = await this.enqueueOfflineJob(step, context, failure?.kind);
          throw new StepFailureError(error, enqueued);
        }

        throw error;
      }
    }
  }

  private async enqueueOfflineJob(
    step: PipelineStep,
    context: RecordingContext,
    failureKind?: FailureKindValue
  ): Promise<boolean> {
    if (!step.offlineRetry) {
      return false;
    }

    // PBI 2026-09-22-04: regenerate is UPDATE-only — the offline replay
    // rebuilds via 'offline-retry' (an INSERT by URL without the side-effect
    // skips), which would duplicate the very row the update was replacing.
    // The failure surfaces through the normal error path instead. The owner
    // rule lives in decideRecoveryOwner; this gate only asks it whether this
    // record has no recovery owner at all.
    if (decideRecoveryOwner({ targetEntryId: context.data.targetEntryId, enqueued: false }) === 'none') {
      addLog(LogType.INFO, 'Skipping offline job for regenerate (update-only)', {
        url: context.data.url,
        step: step.name,
        traceId: context.traceId
      });
      return false;
    }

    const type: OfflineJobKind = step.offlineRetry.jobKind;

    // PBI 2026-09-12-11: pack through the shared field table so enqueue and
    // retry cannot diverge (the table lives in recordRequestBuilder).
    const payload = extractOfflinePayload(context);

    try {
      // enqueue は失敗時に false を返し throw しない（PBI 2026-09-17-15）。
      const queued = await this.offlineNetworkQueue!.enqueue({ type, payload });
      if (!queued) {
        addLog(LogType.ERROR, 'RecordingPipeline: failed to enqueue offline job', {
          url: context.data.url,
          type,
          traceId: context.traceId,
        });
        return false;
      }
      addLog(LogType.INFO, `RecordingPipeline: queued offline job for ${step.name}`, {
        url: context.data.url,
        type,
        traceId: context.traceId,
        ...(failureKind !== undefined ? { failureKind } : {}),
      });
      return true;
    } catch (enqueueError) {
      addLog(LogType.ERROR, 'RecordingPipeline: failed to enqueue offline job', {
        url: context.data.url,
        type,
        error: errorMessage(enqueueError),
        traceId: context.traceId,
      });
    }
    return false;
  }
}
