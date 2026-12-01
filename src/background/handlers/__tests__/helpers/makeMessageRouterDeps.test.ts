/**
 * makeMessageRouterDeps pin tests (PBI 2026-12-02-01, phase 1).
 *
 * What is pinned here:
 * - The factory return type IS MessageRouterDeps. Together with the
 *   `satisfies MessageRouterDeps` inside the factory, any product-side change
 *   to the port or a member signature must surface as a compile error at the
 *   factory definition (the single drift-detection point) instead of as
 *   per-test `as unknown as` casts.
 * - Overrides are member-checked: an unknown member is a compile error, so
 *   call sites cannot smuggle untyped mocks past the factory.
 * - The defaults construct a working router (runtime smoke).
 */

import { describe, it, expect, expectTypeOf, vi } from 'vitest';
import { createMessageRouter } from '../../MessageRouter.js';
import type { MessageRouterDeps } from '../../MessageRouter.js';
import { makeMessageRouterDeps } from './makeMessageRouterDeps.js';

describe('makeMessageRouterDeps', () => {
  // eslint-disable-next-line vitest/expect-expect -- the expectTypeOf below IS the assertion (compile-time check; the rule does not count it)
  it('returns the full MessageRouterDeps port (factory is the single drift-detection point)', () => {
    expectTypeOf(makeMessageRouterDeps()).toEqualTypeOf<MessageRouterDeps>();
  });

  it('rejects unknown override members at compile time (no any-escape)', () => {
    expect(() =>
      makeMessageRouterDeps({
        // @ts-expect-error -- an unknown deps member must be a compile error;
        // at runtime the extra key is passed through harmlessly.
        notADepsMember: true,
      }),
    ).not.toThrow();
  });

  it('defaults construct a working router (external sender is rejected by trust, not by a deps crash)', async () => {
    const router = createMessageRouter(makeMessageRouterDeps());
    const sendResponse = vi.fn();

    const handled = router.dispatch(
      { type: 'CONSENT_STATE_CHANGED', payload: {}, protocolVersion: 1 },
      { id: 'external-extension-id' } as chrome.runtime.MessageSender,
      sendResponse,
    );
    await Promise.resolve();

    expect(handled).toBe(false);
    expect(sendResponse).not.toHaveBeenCalledWith({ success: true });
  });
});
