/**
 * makeAutoTagUndoDeps - type-safe AutoTagUndoDeps mock factory
 * (PBI 2026-12-02-01, phase 2 batch 2: port-unit mock factory pattern).
 *
 * The former hand-built deps() in autoTagUndo.test.ts needed
 * `as unknown as AutoTagUndoDeps & { updateTags: ReturnType<typeof vi.fn> }`
 * because the intersection annotation defeated structural inference. Here the
 * literal is checked with `satisfies AutoTagUndoDeps` (so a product-side
 * change to the port surfaces as a compile error HERE) and the returned type
 * is inferred with updateTags kept as its Mock type, which is what the mock
 * accessor assertions actually need - no cast, no intersection annotation.
 */

import { vi } from 'vitest';
import type { AutoTagUndoDeps, AutoTagUndoRow } from '../../autoTagUndo.js';

export function makeAutoTagUndoDeps(overrides: Partial<AutoTagUndoDeps> = {}) {
  const updateTags = vi.fn(async (_id: number, _tags: string): Promise<void> => {});
  return {
    queryByTag: async (): Promise<AutoTagUndoRow[]> => [],
    updateTags,
    ...overrides,
  } satisfies AutoTagUndoDeps;
}
