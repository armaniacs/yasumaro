/**
 * makeUntouchedStepDeps - a typed StepDeps that throws if reached
 * (PBI 2026-12-02-01, phase 2 batch 3: port-unit mock factory pattern).
 *
 * The StepExecutor tests pin "the executor must never touch deps" by passing
 * `undefined as unknown as StepDeps`: reaching any member crashed the test
 * with a TypeError on undefined, but the pin itself was written as a
 * double cast. This helper keeps the same runtime pin (any member access
 * throws, now with an explicit message) while the returned value is a
 * genuine (proxied) StepDeps - no cast at the call sites.
 *
 * The single boundary cast below is on the Proxy target only (never handed
 * out as-is), the same documented-exception idiom as makeObsidianClientStub.
 */

import type { StepDeps } from '../../types.js';

export function makeUntouchedStepDeps(): StepDeps {
  return new Proxy<StepDeps>({} as StepDeps, {
    get(_target, prop) {
      throw new Error(
        `StepExecutor touched deps.${String(prop)} — this test pins that deps must not be reached`,
      );
    },
  });
}
