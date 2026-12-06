import {
  type AIService,
  type AISummaryOptions,
  type AISummaryResult,
  type AISummaryMode,
  type AiTestProgress,
  type AiConnectionTestResult,
  type AiProviderTestResult,
} from './AIService.js';
import { settingsRepository, type SettingsReader } from '../../utils/storage/SettingsRepository.js';
import { DEFAULT_SETTINGS } from '../../utils/storage/defaults.js';
import { StorageKeys, Settings, ProviderSlot } from '../../utils/storage/types.js';
import { AiModelKey, resolveModelKey } from '../../utils/storage/aiModelKey.js';
import { type AIProviderStrategy } from './providers/index.js';
import { createProviderStrategy, UnknownProviderError, type CreateProviderStrategyFn } from './providerCatalog.js';
import { LogType } from '../../utils/logger/types.js';
import { addLog } from '../../utils/logger/core.js';
import { errorMessage } from '../../utils/errorUtils.js';
import { FailureKind, createFailure, resolveFailure, type FailureMetadata } from '../../utils/failureTaxonomy.js';
import { recordAuditLog } from '../../utils/auditLog.js';
import { isEncryptionLockedError } from '../../utils/storage/encryptionLockedError.js';
import { pickDefined } from '../../utils/objectUtils.js';
import { disabledBreaker, type ProviderBreakerLike, type ProviderCooldown } from './providerBreaker.js';

/**
 * PBI 2026-11-11-01: deterministic FNV-1a 32-bit content hash for the
 * in-flight dedupe key. Same input always yields the same fragment, so
 * identical parallel requests still share one provider call, while different
 * content never collides into it. Local on purpose (no new dependency); the
 * raw content never enters the key, only its length plus this hash.
 */
function contentHash(content: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < content.length; i++) {
    hash ^= content.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

interface RemoteAIServiceConfig {
  repo?: SettingsReader;
  /** PBI 27-03: injected breaker; defaults to disabled (try all, remember nothing). */
  breaker?: ProviderBreakerLike;
  /**
   * PBI 2026-10-16-03: the single generation seam. Defaults to the production
   * createProviderStrategy; tests inject a fake function instead of
   * registering fake ids, so a missing catalog row throws UnknownProviderError
   * through the same path production uses.
   */
  createStrategy?: CreateProviderStrategyFn;
}

/**
 * PBI 27-07: whether the breaker may consult or touch its state at all.
 * The flag is a kill switch, not a policy dial, so it defaults to enabled —
 * an absent key must not silently withdraw the PBI 27-03 behaviour. Only an
 * explicit `false` disables it.
 */
export function resolveBreakerGate(settings: Settings): boolean {
  return settings[StorageKeys.AI_PROVIDER_BREAKER_ENABLED] !== false;
}

export class RemoteAIService implements AIService {
  private createStrategy: CreateProviderStrategyFn;
  private inFlightSummaryRequests: Map<string, Promise<AISummaryResult>>;
  private repo: SettingsReader;
  private breaker: ProviderBreakerLike;
  /**
   * PBI 27-07: the disabled-gate notice is a one-shot, not a per-request log —
   * the gate is a persistent setting, so saying so on every summary would
   * bury the rest of the log. Reset with the service worker, which is the
   * lifetime of this instance.
   */
  private loggedBreakerGateDisabled: boolean;

  constructor(private config: RemoteAIServiceConfig = {}) {
    this.createStrategy = config.createStrategy ?? createProviderStrategy;
    this.inFlightSummaryRequests = new Map();
    this.repo = config.repo ?? settingsRepository;
    this.breaker = config.breaker ?? disabledBreaker;
    this.loggedBreakerGateDisabled = false;
  }

  /** Load the full settings snapshot via the injected repository seam. */
  private loadSettings(): Promise<Settings> {
    return this.repo.getAll();
  }

  /** Maximum number of provider slots to process. */
  private static readonly MAX_PROVIDERS = 10;

  /**
   * Per-slot failure text (PBI 2026-09-22-04 follow-up). Providers stuff
   * their error into `summary`; a success-but-short summary gets an explicit
   * marker so "why was this slot skipped" is never ambiguous. Truncated —
   * this string is rendered in the history entry's error row.
   */
  private static describeSlotFailure(result: AISummaryResult, minLength: number): string {
    if (result.success === false) {
      const text = (result.error ?? result.summary ?? 'unknown error').trim();
      return text.substring(0, 300);
    }
    return `summary too short (${result.summary.length} < minLength ${minLength})`;
  }

  /**
   * Text for a call where every slot was held back by the breaker. Naming the
   * provider and the remaining wait is the point: the configuration is fine and
   * the user must not be sent to settings, nor have this text stored as their
   * page summary.
   */
  private static describeSuppressed(suppressed: { provider: string; cooldown?: ProviderCooldown }[]): string {
    const names = suppressed.map((s) => s.provider).join(', ');
    const soonest = Math.min(...suppressed.map((s) => s.cooldown?.openUntil ?? Date.now()));
    const minutes = Math.max(1, Math.ceil((soonest - Date.now()) / 60_000));
    return `Error: AI summary skipped — ${names} is temporarily paused after repeated failures. Retrying in about ${minutes} minute${minutes === 1 ? '' : 's'}.`;
  }

  private resolveProviderSlots(settings: Settings): ProviderSlot[] {
    const slots = settings[StorageKeys.AI_PROVIDER_PRIORITY_LIST] ?? [];
    const fallbackProvider = settings[StorageKeys.AI_PROVIDER]
      ?? (DEFAULT_SETTINGS[StorageKeys.AI_PROVIDER] as string);
    const resolved = (slots.length > 0)
      ? slots
      : [{ provider: fallbackProvider }];
    return resolved.slice(0, RemoteAIService.MAX_PROVIDERS);
  }

  private applySlotModel(settings: Settings, slot: ProviderSlot): Settings {
    if (!slot.model) {
      return settings;
    }
    const key = resolveModelKey(slot.provider);
    return { ...settings, [key]: slot.model } as Settings;
  }

  private resolveEffectiveModel(settings: Settings, slot: ProviderSlot): string | undefined {
    if (slot.model) {
      return slot.model;
    }
    // PBI 2026-12-03-04: one spelling for the dynamic model read — AiModelKey
    // owns the cast and the unset/empty-as-unset semantics.
    return AiModelKey.for(slot.provider).readModel(settings);
  }

  /**
   * One catch body for both fallible seams in processSummarySlot (strategy
   * creation and generateSummary): locked keys are a configuration skip, any
   * other throw is a generic failure result that still carries its taxonomy
   * classification. The response contract is unchanged.
   */
  private summarizeCaughtError(error: unknown, traceId: string): AISummaryResult {
    if (isEncryptionLockedError(error)) {
      addLog(LogType.WARN, 'AI provider slot skipped: API keys are locked', { traceId });
      return {
        success: false,
        summary: `Error: ${errorMessage(error)}`,
        failure: createFailure(FailureKind.CONFIGURATION),
      };
    }
    addLog(LogType.ERROR, `Generate summary failed: ${errorMessage(error)}`, { traceId });
    const result: AISummaryResult = {
      success: false,
      summary: "Error: Failed to generate summary. Please try again.",
    };
    // A provider that threw instead of returning a result must not lose its
    // classification on the way out.
    const failure = resolveFailure(error);
    return failure ? { ...result, failure } : result;
  }

  private async processSummarySlot(
    slot: ProviderSlot,
    settings: Settings,
    content: string,
    tagSummaryMode: boolean,
    traceId: string,
    url: string,
    policy: string,
  ): Promise<AISummaryResult> {
    const effectiveSettings = this.applySlotModel(settings, slot);
    let providerInstance: AIProviderStrategy;
    try {
      providerInstance = this.createStrategy(slot.provider, effectiveSettings);
    } catch (error: unknown) {
      if (error instanceof UnknownProviderError) {
        addLog(LogType.ERROR, `Unknown AI Provider: ${slot.provider}`, { traceId });
        return {
          success: false,
          summary: "Error: AI provider configuration is missing. Please check your settings.",
          failure: createFailure(FailureKind.CONFIGURATION),
        };
      }
      return this.summarizeCaughtError(error, traceId);
    }

    // Egress ledger (PBI 2026-10-23-01): one row per slot attempt, carrying
    // the time, the destination, the masked char count prepared for this
    // provider, and the policy verdict. A slot that fails before the fetch
    // (config error) never reaches this line; a fallback chain records one
    // row per slot that actually sent, so a retry is never double-counted
    // and a skipped slot is never recorded at all.
    // PBI 2026-11-11-01: awaited (was `void`) so a send failure surfaces as a
    // visible WARN instead of a silent audit gap; the summary itself is
    // unaffected because recordAuditLog never throws past this catch.
    try {
      await recordAuditLog({
        provider: slot.provider,
        url,
        charCount: content.length,
        policy,
      });
    } catch (error: unknown) {
      addLog(LogType.WARN, 'Failed to record audit log', {
        provider: slot.provider,
        error: errorMessage(error),
        traceId,
      });
    }

    try {
      const result = await providerInstance.generateSummary(content, tagSummaryMode, traceId);
      return result;
    } catch (error: unknown) {
      return this.summarizeCaughtError(error, traceId);
    }
  }

  async generateSummary(content: string, options?: AISummaryOptions): Promise<AISummaryResult> {
    const settings = await this.loadSettings();
    const minLength = settings[StorageKeys.SUMMARY_MIN_LENGTH]
      ?? (DEFAULT_SETTINGS[StorageKeys.SUMMARY_MIN_LENGTH] as number);
    const slots = this.resolveProviderSlots(settings);

    // PBI 27-07: read the gate off the snapshot we already hold. A second
    // settings read here would make the kill switch cost I/O on every summary,
    // and could disagree with the slots resolved from the same read.
    const breakerGateOpen = resolveBreakerGate(settings);
    if (!breakerGateOpen && !this.loggedBreakerGateDisabled) {
      this.loggedBreakerGateDisabled = true;
      addLog(LogType.INFO, 'AI provider circuit breaker disabled by user setting');
    }

    // In-flight deduplication: concurrent calls for the same URL, mode, AND
    // content share one provider slot loop (FinOptimization: prevent duplicate
    // API costs). PBI 2026-11-11-01: the key used to be url+mode only, so same
    // URL with different content collided into one promise and returned the
    // wrong summary. Identical content still shares (criterion 2 preserved).
    const url = options?.url ?? '';
    const tagSummaryMode = options?.tagSummaryMode ?? false;
    const dedupeKey = url ? `${url}::${tagSummaryMode}::${content.length}:${contentHash(content)}` : null;

    if (dedupeKey) {
      const existing = this.inFlightSummaryRequests.get(dedupeKey);
      if (existing) {
        return existing;
      }
    }

    const requestPromise = (async (): Promise<AISummaryResult> => {
      let lastResult: AISummaryResult = {
        success: false,
        summary: "Error: AI provider configuration is missing. Please check your settings.",
        failure: createFailure(FailureKind.CONFIGURATION),
      };
      const attemptedProviders: string[] = [];
      const slotFailures: { provider: string; model?: string; error: string; failure?: FailureMetadata }[] = [];
      // Slots the breaker held back, with the cooldown that suppressed them.
      const suppressed: { provider: string; cooldown?: ProviderCooldown }[] = [];
      // Aggregate carrier: the FIRST slot that classified its failure. A total
      // failure stays a result (never a throw) so privacyPipeline's branch and
      // the result contract are unchanged; the kind simply rides along.
      let aggregateFailure: FailureMetadata | undefined;

      for (let index = 0; index < slots.length; index++) {
        const slot = slots[index]!;
        const slotModel = this.resolveEffectiveModel(settings, slot);
        // PBI 27-03: a slot in breaker cooldown is not attempted at all.
        // Skipped slots stay out of attemptedProviders (they were never
        // tried) and out of slotFailures (a skip is not a failure). When every
        // slot is cooling down the result must say so — falling through to
        // `lastResult` would tell the user their provider configuration is
        // missing, which is false for a provider that is only suppressed.
        // PBI 27-07: with the gate off the breaker is not consulted at all, so
        // `suppressed` stays empty and this branch is unreachable.
        if (breakerGateOpen && !(await this.breaker.shouldAttempt(slot.provider, slotModel))) {
          const cooldown = await this.breaker.cooldown(slot.provider, slotModel);
          suppressed.push({ provider: slot.provider, ...(cooldown ? { cooldown } : {}) });
          addLog(LogType.INFO, 'AI provider slot skipped (breaker cooldown)', {
            provider: slot.provider,
            ...pickDefined({ model: slotModel }),
            traceId: options?.traceId ?? '',
          });
          continue;
        }
        attemptedProviders.push(slot.provider);
        const result = await this.processSummarySlot(
          slot,
          settings,
          content,
          tagSummaryMode,
          options?.traceId ?? '',
          url,
          options?.policy ?? 'allowed',
        );
        if (breakerGateOpen) {
          if (result.success) {
            // Any success resets the breaker — even a too-short one: the
            // provider answered, so it is healthy (policy §3).
            await this.breaker.recordSuccess(slot.provider, slotModel);
          } else if (result.failure !== undefined) {
            // Only taxonomy-carrying failures feed the breaker. Success-but-
            // short results and unclassified failures are not breaker inputs.
            await this.breaker.recordFailure(slot.provider, slotModel, result.failure);
          }
        }
        if (result.success && result.summary.length >= minLength) {
          // A later slot recovered — keep the earlier failures for diagnostics.
          return slotFailures.length > 0 ? { ...result, slotFailures } : result;
        }
        // PBI 2026-09-22-04 follow-up: the fallback chain is only debuggable
        // if EACH failed slot says who failed and why — the previous loop kept
        // only the last error, so every multi-provider failure looked like one
        // provider's message. Capture + log per-slot detail, then continue.
        const error = RemoteAIService.describeSlotFailure(result, minLength);
        slotFailures.push({
          provider: slot.provider,
          ...(slot.model ? { model: slot.model } : {}),
          error,
          ...(result.failure ? { failure: result.failure } : {}),
        });
        if (aggregateFailure === undefined && result.failure !== undefined) {
          aggregateFailure = result.failure;
        }
        addLog(LogType.WARN, 'AI provider slot failed, trying next provider', {
          provider: slot.provider,
          ...(slot.model ? { model: slot.model } : {}),
          index,
          total: slots.length,
          error,
          traceId: options?.traceId ?? '',
        });
        lastResult = result;
      }

      if (attemptedProviders.length === 0 && suppressed.length > 0) {
        return {
          success: false,
          summary: RemoteAIService.describeSuppressed(suppressed),
          ...(suppressed[0]?.cooldown ? { failure: createFailure(suppressed[0].cooldown.kind) } : {}),
          attemptedProviders,
          slotFailures,
        };
      }

      return {
        ...lastResult,
        attemptedProviders,
        slotFailures,
        ...(aggregateFailure !== undefined ? { failure: aggregateFailure } : {}),
      };
    })();

    if (dedupeKey) {
      this.inFlightSummaryRequests.set(dedupeKey, requestPromise);
      // PBI 2026-12-03-04: this chain exists only to clean the dedupe entry
      // once the shared request settles. Its derived promise rejects whenever
      // requestPromise rejects; the rejection is already delivered to the
      // real caller through requestPromise, so the chain ends in an explicit,
      // intentional discard — never an unhandled rejection on the SW's
      // failure path. Return contract unchanged: callers hold requestPromise.
      requestPromise.finally(() => {
        this.inFlightSummaryRequests.delete(dedupeKey);
      }).catch(() => {});
    }

    return requestPromise;
  }

  getSupportedModes(): AISummaryMode[] {
    return ['full_pipeline', 'masked_cloud'];
  }

  /**
   * One spelling for the two testConnection throw paths (PBI 2026-12-03-04):
   * strategy creation and providerInstance.testConnection() push the identical
   * providerResults entry — field order included — and log the same line, so
   * both spell it through this helper. The UnknownProviderError path stays
   * separate on purpose: its message and debug content differ. `start` is the
   * slot's performance.now() baseline.
   */
  private pushFailure(
    providerResults: AiProviderTestResult[],
    slot: ProviderSlot,
    effectiveModel: string | undefined,
    msg: string,
    start: number,
  ): void {
    addLog(LogType.ERROR, `Connection test failed for ${slot.provider}: ${msg}`);
    providerResults.push({
      provider: slot.provider,
      success: false,
      message: msg,
      elapsedMs: performance.now() - start,
      debug: { error: msg },
      ...pickDefined({ model: effectiveModel }),
    });
  }

  async testConnection(
    onProgress?: (progress: AiTestProgress) => void,
    runId?: string,
  ): Promise<AiConnectionTestResult> {
    const settings = await this.loadSettings();
    const slots = this.resolveProviderSlots(settings);
    const breakerGateOpen = resolveBreakerGate(settings);

    const providerResults: AiProviderTestResult[] = [];
    let anySuccess = false;

    for (const [index, slot] of slots.entries()) {
      const slotStart = performance.now();
      const effectiveModel = this.resolveEffectiveModel(settings, slot);
      onProgress?.({
        provider: slot.provider,
        index,
        total: slots.length,
        ...pickDefined({ model: effectiveModel }),
        ...(runId !== undefined ? { runId } : {}),
      });

      const effectiveSettings = this.applySlotModel(settings, slot);

      let providerInstance: AIProviderStrategy;
      try {
        providerInstance = this.createStrategy(slot.provider, effectiveSettings);
      } catch (error: unknown) {
        if (error instanceof UnknownProviderError) {
          providerResults.push({
            provider: slot.provider,
            success: false,
            message: `Unknown provider: ${slot.provider}`,
            elapsedMs: performance.now() - slotStart,
            debug: { error: `Provider "${slot.provider}" is not registered` },
            ...pickDefined({ model: effectiveModel }),
          });
          continue;
        }
        const msg = errorMessage(error);
        this.pushFailure(providerResults, slot, effectiveModel, msg, slotStart);
        continue;
      }

      try {
        const result = await providerInstance.testConnection();
        providerResults.push({
          provider: slot.provider,
          success: result.success,
          message: result.message,
          elapsedMs: performance.now() - slotStart,
          ...pickDefined({ model: effectiveModel, debug: result.debug }),
        });
        if (result.success) {
          anySuccess = true;
        }
      } catch (error: unknown) {
        this.pushFailure(providerResults, slot, effectiveModel, errorMessage(error), slotStart);
      }
    }

    // PBI 27-08: a passing diagnostic is the user telling us the credentials
    // are fixed, which is the one thing a cooldown cannot work out for itself —
    // an auth failure parks a provider for 15 minutes with no other way out.
    // Only success clears: a failing probe proves nothing the breaker does not
    // already know, and policy §7 keeps test results out of breaker state.
    // Gated like every other breaker touch, so the kill switch still wins.
    if (breakerGateOpen && anySuccess) {
      await this.breaker.clearAll();
      addLog(LogType.INFO, 'AI provider circuit breaker cooldown cleared after a successful connection test');
    }

    const overallMessage = anySuccess
      ? providerResults.filter(r => r.success).map(r => `${r.provider}: OK`).join(', ')
      : providerResults.map(r => `${r.provider}: ${r.message}`).join('; ');

    return {
      success: anySuccess,
      message: overallMessage,
      providers: providerResults,
    };
  }
}
