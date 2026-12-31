// @layer 1 — PrivacyCache (5m TTL, part of RecordingCache deep module)

import { LogType } from '../../utils/logger/types.js';
import { addLog } from '../../utils/logger/core.js';
import { errorMessage } from '../../utils/errorUtils.js';
import type { PrivacyInfo } from '../../utils/privacyChecker.js';
import { isPrivacyInfo } from '../../utils/privacyChecker.js';
import { getSessionStoragePort, isSessionStorageAvailable } from '../../utils/storage/sessionStoragePort.js';

export const PRIVACY_CACHE_TTL = 5 * 60 * 1000;

function normalizeUrlForCache(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    let normalized = parsed.toString();
    if (normalized.endsWith('/') && parsed.pathname !== '/') normalized = normalized.slice(0, -1);
    return normalized;
  } catch {
    return url;
  }
}

export class PrivacyCache {
  private cache: Map<string, PrivacyInfo> | null = null;
  private timestamp: number | null = null;

  get(): Map<string, PrivacyInfo> | null {
    return this.cache;
  }

  setEntry(url: string, info: PrivacyInfo): void {
    if (!this.cache) {
      this.cache = new Map();
      this.timestamp = Date.now();
    }
    this.cache.set(url, info);
  }

  size(): number {
    return this.cache?.size ?? 0;
  }

  isInitialized(): boolean {
    return this.cache !== null;
  }

  invalidate(): void {
    this.cache = null;
    this.timestamp = null;
  }

  isStale(now: number): boolean {
    return !this.cache || !this.timestamp || now - this.timestamp >= PRIVACY_CACHE_TTL;
  }

  async getWithFallback(url: string): Promise<PrivacyInfo | null> {
    const now = Date.now();
    const normalizedUrl = normalizeUrlForCache(url);

    if (this.cache) {
      const cached = this.cache.get(normalizedUrl);
      if (cached && now - cached.timestamp < PRIVACY_CACHE_TTL) {
        addLog(LogType.DEBUG, 'Privacy cache hit', { url });
        return cached;
      }
    }

    if (isSessionStorageAvailable()) {
      try {
        const sessionKey = 'privacyCache_' + normalizedUrl;
        const result = await getSessionStoragePort().get(sessionKey);
        const cached = isPrivacyInfo(result[sessionKey]) ? result[sessionKey] : undefined;
        if (cached) {
          if (now - cached.timestamp >= PRIVACY_CACHE_TTL) {
            await getSessionStoragePort().remove(sessionKey);
            addLog(LogType.DEBUG, 'Privacy cache session entry expired, evicted', { url });
          } else {
            if (!this.cache) {
              this.cache = new Map();
              this.timestamp = Date.now();
            }
            this.cache.set(normalizedUrl, cached);
            addLog(LogType.DEBUG, 'Privacy cache restored from session storage', { url });
            return cached;
          }
        }
      } catch (error: unknown) {
        // Fail-open: fall through to a fresh privacy check below. The WARN
        // keeps the failure visible in diagnostic logs (was silent).
        addLog(LogType.WARN, 'PrivacyCache: failed to restore from session storage', { error: errorMessage(error) });
      }
    }

    addLog(LogType.DEBUG, 'Privacy check skipped: no header data', { url });
    return null;
  }

  getState(): { cache: Map<string, PrivacyInfo> | null; timestamp: number | null } {
    return { cache: this.cache, timestamp: this.timestamp };
  }

  setState(cache: Map<string, PrivacyInfo> | null, timestamp: number | null): void {
    this.cache = cache;
    this.timestamp = timestamp;
  }

  async clearSession(): Promise<void> {
    if (isSessionStorageAvailable()) {
      try {
        const all = await getSessionStoragePort().get(null);
        const privacyKeys = Object.keys(all).filter((k) => k.startsWith('privacyCache_'));
        if (privacyKeys.length > 0) await getSessionStoragePort().remove(privacyKeys);
      } catch (error: unknown) {
        // Best-effort cleanup: keys stay until session end. The WARN keeps
        // the failure visible in diagnostic logs (was silent).
        addLog(LogType.WARN, 'PrivacyCache: failed to clear session keys', { error: errorMessage(error) });
      }
    }
  }
}
