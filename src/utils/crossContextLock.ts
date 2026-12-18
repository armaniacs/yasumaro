// @layer 0 — Foundation (no chrome dependency; injectable lock manager)
/**
 * crossContextLock.ts — cross-context mutual exclusion via the Web Locks API.
 *
 * WHY Web Locks: module-level mutexes (Mutex.ts) are per-realm. Extension pages
 * and the service worker are separate JS contexts that share one
 * chrome.storage; two contexts can initialize the same storage record
 * concurrently when each only serializes locally (the 2026-12-19 anonymous
 * KEK race: both saw no salt/secret, both wrote their own pair, and one
 * context's ciphertext became undecryptable). Web Locks are scoped to the
 * extension origin and visible across pages and workers, which is the only
 * built-in coordination primitive that spans those realms (master-password
 * rotation already relies on it in rotationLock.ts).
 */
export type CrossContextLocks = Pick<LockManager, 'request'>;

/**
 * Run `fn` while holding an exclusive Web Lock named `name`.
 *
 * Unlike rotationLock's `ifAvailable` lock, this one always WAITS for a
 * holder to release: callers are initializing shared state and must run after
 * the holder (then re-read storage), never fail fast with "in progress".
 * Fail-closed when the Web Locks API is unavailable, matching rotationLock.
 */
export async function withCrossContextLock<T>(
  name: string,
  fn: () => Promise<T>,
  locks: CrossContextLocks | null = globalThis.navigator?.locks ?? null,
): Promise<T> {
  if (locks === null) {
    throw new Error('CROSS_CONTEXT_LOCK_UNAVAILABLE: Web Locks API is not available');
  }
  return locks.request(name, { mode: 'exclusive' }, () => fn());
}
