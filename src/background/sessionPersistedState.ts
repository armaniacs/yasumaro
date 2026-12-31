/**
 * Shared restore-once state persisted to chrome.storage.session.
 * Used by service-worker-lifetime counters/tokens (envelope policy, digest
 * batch, sqlite alert) instead of three hand-rolled copies.
 */

export interface SessionPersistedState<T> {
  readonly value: T;
  restore(): Promise<T>;
  update(updater: (current: T) => T): T;
  afterRestore(fn: () => void): void;
  resetForTesting(): void;
}

export function createSessionPersistedState<T>(options: {
  key: string;
  initial: T;
  validate: (raw: unknown, current: T) => T | null;
}): SessionPersistedState<T> {
  const { key, initial, validate } = options;
  let current = initial;
  let mutated = false;
  let restored = false;
  let restorePromise: Promise<T> | null = null;

  const persist = (value: T): void => {
    try {
      void chrome.storage.session.set({ [key]: value }).catch(() => undefined);
    } catch {
      // Best-effort; in-memory state still protects this SW lifetime.
    }
  };

  const state: SessionPersistedState<T> = {
    get value() {
      return current;
    },
    restore() {
      restorePromise ??= (async () => {
        try {
          const stored = (await chrome.storage.session.get(key)) as Record<string, unknown>;
          if (!mutated) {
            const parsed = validate(stored[key], current);
            if (parsed !== null) current = parsed;
          }
        } catch {
          // Unavailable session storage means a fresh value; keep current.
        } finally {
          restored = true;
        }
        return current;
      })();
      return restorePromise;
    },
    update(updater) {
      mutated = true;
      current = updater(current);
      persist(current);
      return current;
    },
    afterRestore(fn) {
      if (restored) {
        fn();
        return;
      }
      void state.restore().then(fn);
    },
    resetForTesting() {
      current = initial;
      mutated = false;
      restored = false;
      restorePromise = null;
      try {
        void chrome.storage.session.remove(key).catch(() => undefined);
      } catch {
        // Test environments without session storage; in-memory reset suffices.
      }
    },
  };
  return state;
}
