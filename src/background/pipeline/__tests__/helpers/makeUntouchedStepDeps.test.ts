/**
 * makeUntouchedStepDeps pin tests (PBI 2026-12-02-01, phase 2 batch 3).
 *
 * What is pinned here:
 * - The helper IS a StepDeps at the type level (call sites need no cast).
 * - The runtime pin holds: any member access throws with an explicit
 *   message, so an executor that starts touching deps fails loudly instead
 *   of passing vacuously.
 */

import { describe, it, expect, expectTypeOf } from 'vitest';
import type { StepDeps } from '../../types.js';
import { makeUntouchedStepDeps } from './makeUntouchedStepDeps.js';

describe('makeUntouchedStepDeps', () => {
  // eslint-disable-next-line vitest/expect-expect -- the expectTypeOf below IS the assertion (compile-time check; the rule does not count it)
  it('is typed as the full StepDeps port (call sites need no cast)', () => {
    expectTypeOf(makeUntouchedStepDeps()).toEqualTypeOf<StepDeps>();
  });

  it('throws on any member access (deps-not-reached pin)', () => {
    const deps = makeUntouchedStepDeps();
    expect(() => deps.obsidian).toThrow(/must not be reached/);
    expect(() => deps.aiService).toThrow(/must not be reached/);
    expect(() => deps.urlStore).toThrow(/must not be reached/);
  });

  it('throws even for members absent from the literal object (proxy, not key omission)', () => {
    const deps = makeUntouchedStepDeps();
    expect(() => (deps as unknown as Record<string, unknown>).anythingElse).toThrow(/must not be reached/);
  });
});
