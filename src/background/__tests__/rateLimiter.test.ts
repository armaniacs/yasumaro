import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RateLimiter } from '../rateLimiter.js';
import { SessionStore, type SessionStorePort } from '../scheduling/sessionStore.js';

function makeSessionStore(): SessionStore {
  const map = new Map<string, unknown>();
  const store = {
    get: vi.fn((key: string) => Promise.resolve(map.get(key) ?? null)),
    set: vi.fn((key: string, value: unknown) => { map.set(key, value); return Promise.resolve(); }),
  } as unknown as SessionStore;
  (SessionStore as unknown as Record<string, unknown>).mapToEntries = vi.fn(
    (m: Map<string, unknown>) => [...m.entries()]
  );
  return store;
}

describe('RateLimiter', () => {
  let rateLimiter: RateLimiter;
  let sessionStore: SessionStore;
  const settings = {};

  beforeEach(() => {
    sessionStore = makeSessionStore();
    rateLimiter = new RateLimiter(sessionStore);
  });

  it('allows first request for a new sender', async () => {
    const result = await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    expect(result.allowed).toBe(true);
  });

  it('allows requests under the rate limit', async () => {
    for (let i = 0; i < 5; i++) {
      const result = await rateLimiter.check({ url: 'https://example.com/page' }, settings);
      expect(result.allowed).toBe(true);
    }
  });

  it('blocks requests exceeding the rate limit (default max=5)', async () => {
    for (let i = 0; i < 5; i++) {
      await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    }
    const result = await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    expect(result.allowed).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('different origins have independent rate limits', async () => {
    for (let i = 0; i < 5; i++) {
      await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    }
    const result = await rateLimiter.check({ url: 'https://other.com/page' }, settings);
    expect(result.allowed).toBe(true);
  });

  it('removeOrigin removes rate limit state for that origin', async () => {
    for (let i = 0; i < 5; i++) {
      await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    }
    rateLimiter.removeOrigin('https://example.com');
    const result = await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    expect(result.allowed).toBe(true);
  });

  it('removeTab is a deprecated no-op', async () => {
    for (let i = 0; i < 5; i++) {
      await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    }
    rateLimiter.removeTab(1);
    const result = await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    expect(result.allowed).toBe(false);
  });

  it('clear resets all rate limit state', async () => {
    for (let i = 0; i < 5; i++) {
      await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    }
    rateLimiter.clear();
    const result = await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    expect(result.allowed).toBe(true);
  });

  it('custom rate limit max from settings', async () => {
    const customSettings = { skip_ai_rate_limit_max: 2 };
    await rateLimiter.check({ url: 'https://example.com/page' }, customSettings);
    await rateLimiter.check({ url: 'https://example.com/page' }, customSettings);
    const result = await rateLimiter.check({ url: 'https://example.com/page' }, customSettings);
    expect(result.allowed).toBe(false);
  });

  it('initialize loads empty state when no session data exists', async () => {
    await rateLimiter.initialize();
    const result = await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    expect(result.allowed).toBe(true);
  });

  it('initialize skips expired entries', async () => {
    const expired = [['origin:https://example.com', { count: 5, resetTime: Date.now() - 1000 }]] as [string, unknown][];
    (sessionStore.get as ReturnType<typeof vi.fn>).mockResolvedValue(expired);

    await rateLimiter.initialize();
    const result = await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    expect(result.allowed).toBe(true);
  });

  it('initialize keeps valid entries and enforces their limit', async () => {
    const valid = [['origin:https://example.com', { count: 5, resetTime: Date.now() + 60000 }]] as [string, unknown][];
    (sessionStore.get as ReturnType<typeof vi.fn>).mockResolvedValue(valid);

    await rateLimiter.initialize();
    const result = await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    expect(result.allowed).toBe(false);
  });

  it('reload replaces current state with persisted state', async () => {
    await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    const reloaded = [['origin:https://other.com', { count: 5, resetTime: Date.now() + 60000 }]] as [string, unknown][];
    (sessionStore.get as ReturnType<typeof vi.fn>).mockResolvedValue(reloaded);

    await rateLimiter.reload();
    const exampleResult = await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    const otherResult = await rateLimiter.check({ url: 'https://other.com/page' }, settings);
    expect(exampleResult.allowed).toBe(true);
    expect(otherResult.allowed).toBe(false);
  });

  it('reload skips expired entries', async () => {
    const expired = [['origin:https://example.com', { count: 5, resetTime: Date.now() - 1000 }]] as [string, unknown][];
    (sessionStore.get as ReturnType<typeof vi.fn>).mockResolvedValue(expired);

    await rateLimiter.reload();
    const result = await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    expect(result.allowed).toBe(true);
  });

  it('resets count when previous window has expired', async () => {
    const past = Date.now() - 1000;
    const future = Date.now() + 60000;
    const expired = [['origin:https://example.com', { count: 5, resetTime: past }]] as [string, unknown][];
    (sessionStore.get as ReturnType<typeof vi.fn>).mockResolvedValue(expired);

    await rateLimiter.initialize();
    // After expiration, first check should reset count to 1 with a new window.
    const result = await rateLimiter.check({ url: 'https://example.com/page' }, settings);
    expect(result.allowed).toBe(true);
    expect(rateLimiter['state'].get('origin:https://example.com')?.count).toBe(1);
    expect(rateLimiter['state'].get('origin:https://example.com')?.resetTime).toBeGreaterThan(future - 1000);
  });
});

describe('RateLimiter — origin-based sender key (H4)', () => {
  let limiter: RateLimiter;
  let store: SessionStore;

  beforeEach(() => {
    store = makeSessionStore();
    limiter = new RateLimiter(store);
  });

  it('uses origin as the sender key, not tabId', async () => {
    const sender = { url: 'https://example.com/page1', tab: { id: 1 } };
    const result = await limiter.check(sender, {});
    expect(result.allowed).toBe(true);
    expect(limiter['state'].has('origin:https://example.com')).toBe(true);
  });

  it('rate limit applies across all tabs from the same origin', async () => {
    const settings = { skip_ai_rate_limit_max: 2 };
    await limiter.check({ url: 'https://example.com/p1' }, settings);
    await limiter.check({ url: 'https://example.com/p2' }, settings);
    const result = await limiter.check({ url: 'https://example.com/p3' }, settings);
    expect(result.allowed).toBe(false);
  });

  it('handles sender with no url gracefully', async () => {
    const result = await limiter.check(undefined, {});
    expect(result.allowed).toBe(true);
    expect(limiter['state'].has('origin:unknown')).toBe(true);
  });

  it('handles sender with invalid url gracefully', async () => {
    const result = await limiter.check({ url: 'not-a-url' }, {});
    expect(result.allowed).toBe(true);
    expect(limiter['state'].has('origin:unknown')).toBe(true);
  });

  it('persists state via sessionStore.set on check', async () => {
    await limiter.check({ url: 'https://example.com/' }, {});
    expect(store.set).toHaveBeenCalled();
  });

  it('persists state with flushImmediately so it survives service-worker termination', async () => {
    await limiter.check({ url: 'https://example.com/' }, {});
    expect(store.set).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Array),
      { flushImmediately: true }
    );
  });
});

describe('RateLimiter with a fake SessionStorePort', () => {
  // SessionStore具象クラスに結合していないことを示すため、
  // 具象クラスを継承しない最小のフェイク実装を注入する（castなしで型が通る）。
  class FakeSessionStore implements SessionStorePort {
    private data = new Map<string, unknown>();

    async get<T>(key: string): Promise<T | null> {
      return (this.data.get(key) as T) ?? null;
    }

    async set(key: string, value: unknown): Promise<void> {
      this.data.set(key, value);
    }

    remove(key: string): void {
      this.data.delete(key);
    }
  }

  it('allows requests through a fake store implementation', async () => {
    const rateLimiter = new RateLimiter(new FakeSessionStore());
    const result = await rateLimiter.check({ url: 'https://example.com/page' }, {});
    expect(result.allowed).toBe(true);
  });
});
