// @layer 1 — Infrastructure: injectable chrome.storage.session seam
/**
 * SessionStoragePort — single owner of chrome.storage.session access.
 *
 * The service worker lifetime state is session-scoped. Modules use this port
 * (and the test override) instead of touching chrome.storage.session directly
 * so failure behavior and test injection stay explicit.
 */

export interface SessionStoragePort {
  get(keys: string | string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
}

export function isSessionStorageAvailable(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.session);
}

export class ChromeSessionStoragePort implements SessionStoragePort {
  async get(keys: string | string[] | null): Promise<Record<string, unknown>> {
    if (!isSessionStorageAvailable()) {
      throw new Error('chrome.storage.session is unavailable');
    }
    return (await chrome.storage.session.get(keys)) as Record<string, unknown>;
  }

  async set(items: Record<string, unknown>): Promise<void> {
    if (!isSessionStorageAvailable()) {
      throw new Error('chrome.storage.session is unavailable');
    }
    await chrome.storage.session.set(items);
  }

  async remove(keys: string | string[]): Promise<void> {
    if (!isSessionStorageAvailable()) {
      throw new Error('chrome.storage.session is unavailable');
    }
    await chrome.storage.session.remove(keys);
  }
}

export class InMemorySessionStoragePort implements SessionStoragePort {
  private readonly data: Map<string, unknown>;

  constructor(initial: Record<string, unknown> = {}) {
    this.data = new Map(Object.entries(initial));
  }

  async get(keys: string | string[] | null): Promise<Record<string, unknown>> {
    if (keys === null) return Object.fromEntries(this.data);
    const list = Array.isArray(keys) ? keys : [keys];
    const result: Record<string, unknown> = {};
    for (const key of list) {
      if (this.data.has(key)) result[key] = this.data.get(key);
    }
    return result;
  }

  async set(items: Record<string, unknown>): Promise<void> {
    for (const [key, value] of Object.entries(items)) this.data.set(key, value);
  }

  async remove(keys: string | string[]): Promise<void> {
    const list = Array.isArray(keys) ? keys : [keys];
    for (const key of list) this.data.delete(key);
  }
}

const chromePort = new ChromeSessionStoragePort();
let override: SessionStoragePort | null = null;

export function getSessionStoragePort(): SessionStoragePort {
  return override ?? chromePort;
}

/** Test seam: pass null to restore the Chrome-backed default. */
export function setSessionStoragePortOverrideForTesting(port: SessionStoragePort | null): void {
  override = port;
}

/** Best-effort helpers for auxiliary session state that must not break callers. */
export async function getSessionOrNull(
  key: string,
  port: SessionStoragePort = getSessionStoragePort(),
): Promise<unknown> {
  try {
    const result = await port.get(key);
    return result[key];
  } catch {
    return null;
  }
}

export async function setSessionBestEffort(
  items: Record<string, unknown>,
  port: SessionStoragePort = getSessionStoragePort(),
): Promise<void> {
  try {
    await port.set(items);
  } catch {
    // Auxiliary state; caller's in-memory state remains authoritative.
  }
}

export async function removeSessionBestEffort(
  keys: string | string[],
  port: SessionStoragePort = getSessionStoragePort(),
): Promise<void> {
  try {
    await port.remove(keys);
  } catch {
    // Auxiliary state; caller's in-memory state remains authoritative.
  }
}
