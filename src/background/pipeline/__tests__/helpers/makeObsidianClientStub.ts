/**
 * makeObsidianClientStub - ObsidianClient-shaped test stub
 * (PBI 2026-12-02-01, phase 2 batch 2: port-unit mock factory pattern).
 *
 * The real ObsidianClient holds private state (mutex, config), so no object
 * literal can satisfy the class shape. This stub keeps the single member the
 * pipeline steps reach (`appendToDailyNote`) drift-checked against the real
 * class with `satisfies Pick<ObsidianClient, ...>` and needs one documented
 * boundary cast - the module's only one. Unlike the former
 * `vi.fn<() => Promise<void>>` inline stubs, the mock carries the real member
 * signature, so a product-side change surfaces as a compile error here and
 * `toHaveBeenCalledWith` assertions stay argument-checked.
 */

import { vi, type Mock } from 'vitest';
import type { ObsidianClient } from '../../../obsidianClient.js';

/** The mock type tests use to assert on appendToDailyNote calls. */
export type AppendToDailyNoteMock = Mock<
  (content: string, traceId?: string, options?: { dedupe?: boolean }) => Promise<void>
>;

export function makeObsidianClientStub(
  appendToDailyNote: AppendToDailyNoteMock = vi
    .fn<(content: string, traceId?: string, options?: { dedupe?: boolean }) => Promise<void>>()
    .mockResolvedValue(undefined),
): ObsidianClient & { appendToDailyNote: AppendToDailyNoteMock } {
  return {
    appendToDailyNote,
  } satisfies Pick<ObsidianClient, 'appendToDailyNote'> as ObsidianClient & {
    appendToDailyNote: AppendToDailyNoteMock;
  };
}
