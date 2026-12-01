/**
 * makeAiServiceStub - type-safe AIService mock factory
 * (PBI 2026-12-02-01, phase 2 batch 2: port-unit mock factory pattern).
 *
 * The literal is checked with `satisfies AIService`, so a product-side change
 * to the interface surfaces as a compile error HERE. Every member defaults to
 * an inert typed vi.fn; pass overrides for the members a test asserts on.
 */

import { vi } from 'vitest';
import type { AIService, AiConnectionTestResult, AISummaryMode } from '../../../ai/AIService.js';
import type { AISummaryResult } from '../../../ai/providers/ProviderStrategy.js';

export function makeAiServiceStub(overrides: Partial<AIService> = {}) {
  const testConnection = vi
    .fn<(onProgress?: unknown, runId?: string) => Promise<AiConnectionTestResult>>()
    .mockResolvedValue({ success: true, message: 'ok', providers: [] });
  return {
    generateSummary: vi
      .fn<(content: string, options?: unknown) => Promise<AISummaryResult>>()
      .mockResolvedValue({ success: true, summary: '' }),
    getSupportedModes: vi.fn<() => AISummaryMode[]>().mockReturnValue([]),
    testConnection,
    ...overrides,
  } satisfies AIService;
}
