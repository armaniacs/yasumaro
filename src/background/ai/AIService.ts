import type { AISummaryResult } from './providers/ProviderStrategy.js';
import type { AiTestProgress } from '../../messaging/messageEnvelope.js';

export type { AISummaryResult } from './providers/ProviderStrategy.js';

// Canonical home is the neutral wire layer (PBI 2026-12-06-02):
// AiTestProgressMessage carries it on the wire. Re-exported here so
// existing importers keep working.
export type { AiTestProgress } from '../../messaging/messageEnvelope.js';

export type AISummaryMode = 'full_pipeline' | 'local_only' | 'masked_cloud' | 'auto';

export interface AISummaryOptions {
  mode?: AISummaryMode;
  tagSummaryMode?: boolean;
  url?: string;
  traceId?: string;
  /**
   * Applied per-domain egress policy (PBI 2026-10-23-01). Rides the send so
   * the egress ledger records the verdict for this domain.
   */
  policy?: string;
}

/**
 * Outcome of testing a single provider slot.
 */
export interface AiProviderTestResult {
  provider: string;
  model?: string;
  success: boolean;
  message: string;
  /** Wall-clock time spent testing this provider, in milliseconds. */
  elapsedMs: number;
  debug?: {
    prompt?: string;
    response?: string;
    error?: string;
    hasContent?: boolean;
    statusCode?: number;
    availability?: string;
  };
}

/** Aggregate outcome of testing every configured provider slot. */
export interface AiConnectionTestResult {
  success: boolean;
  message: string;
  providers: AiProviderTestResult[];
}

/**
 * Backward-compatible alias for AiConnectionTestResult.
 * Named this way in the original aiClient.ts; kept so existing callers
 * that imported MultiProviderTestResult don't break during migration.
 */
export type MultiProviderTestResult = AiConnectionTestResult;

export interface AIService {
  generateSummary(content: string, options?: AISummaryOptions): Promise<AISummaryResult>;
  getSupportedModes(): AISummaryMode[];
  /**
   * Verify that the configured AI provider is reachable and actually answers.
   *
   * Lives on AIService rather than only on AIClient so that callers never need
   * a direct AIClient reference just to test connectivity (see ADR
   * 2026-07-27). Before this existed, service-worker.ts had to reach past the
   * abstraction for the TEST_AI / TEST_CONNECTIONS handlers, which let the
   * connection-test path and the summarization path drift apart — the Gemini
   * thinking-budget bug had to be fixed twice as a result.
   */
  testConnection(
    onProgress?: (progress: AiTestProgress) => void,
    runId?: string,
  ): Promise<AiConnectionTestResult>;
}
