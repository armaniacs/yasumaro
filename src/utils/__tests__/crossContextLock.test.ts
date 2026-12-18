/**
 * crossContextLock.test.ts
 *
 * The anonymous key-material initialization must serialize across extension
 * pages and the service worker through Web Locks (2026-12-19 CI flake). These
 * pin the waiting semantics and the fail-closed contract.
 */
import { describe, it, expect, vi } from 'vitest';
import { withCrossContextLock } from '../crossContextLock.js';

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('withCrossContextLock', () => {
  it('runs fn and returns its value with an exclusive lock under the given name', async () => {
    const request = vi.fn(
      async (_name: string, _options: unknown, callback: (lock: unknown) => Promise<unknown>) => callback({}),
    );
    const locks = { request } as unknown as Pick<LockManager, 'request'>;

    await expect(withCrossContextLock('test:lock', async () => 'ok', locks)).resolves.toBe('ok');
    expect(request).toHaveBeenCalledWith('test:lock', { mode: 'exclusive' }, expect.any(Function));
  });

  it('fails closed when the Web Locks API is unavailable', async () => {
    const fn = vi.fn(async () => 'never');
    await expect(withCrossContextLock('test:lock', fn, null)).rejects.toThrow(/CROSS_CONTEXT_LOCK_UNAVAILABLE/);
    expect(fn).not.toHaveBeenCalled();
  });

  it('waits for an existing exclusive holder instead of failing fast', async () => {
    const name = 'yasumaro:test-cross-context-wait';
    const entered = deferred();
    const gate = deferred();
    const holder = navigator.locks.request(name, async () => {
      entered.resolve();
      await gate.promise;
    });
    await entered.promise;

    let ran = false;
    const pending = withCrossContextLock(name, async () => {
      ran = true;
      return 42;
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(ran).toBe(false);

    gate.resolve();
    await holder;
    await expect(pending).resolves.toBe(42);
    expect(ran).toBe(true);
  });

  it('releases the lock when fn throws', async () => {
    const name = 'yasumaro:test-cross-context-throw';
    await expect(
      withCrossContextLock(name, async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    await expect(withCrossContextLock(name, async () => 'again')).resolves.toBe('again');
  });
});
