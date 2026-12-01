/**
 * aiUsageTracker.test.ts
 * aiUsageTracker.ts の単体テスト
 */

import { Crypto } from '@peculiar/webcrypto';
Object.defineProperty(global, 'crypto', { value: new Crypto() });

// StorageKeys come from the real type module: a hand-copied third table here
// silently drifts whenever src/utils/storage/types.ts gains or renames a key.
import { StorageKeys } from '../storage/types.js';
import { DEFAULT_SETTINGS } from '../storage/defaults.js';
import { settingsRepository } from '../storage/SettingsRepository.js';

// The real key derivation is 600k PBKDF2 iterations behind an IndexedDB KEK.
// Neither exists in a unit environment, and SettingsRepository rethrows a
// keyProvider failure — so without this stub the writer path never reaches the
// storage write and the round-trip below could not run. The deltas written
// here hold no API-key field, so the returned key is never used for crypto.
vi.mock('../storage/encryptionSession.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    getOrCreateEncryptionKey: vi.fn(async () => ({}) as CryptoKey),
  };
});

// logger モック
vi.mock('../logger/types.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    LogType: { WARN: 'warn', ERROR: 'error', INFO: 'info', DEBUG: 'debug' },
  }),
);
vi.mock('../logger/core.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    LogType: { WARN: 'warn', ERROR: 'error', INFO: 'info', DEBUG: 'debug' },
  }),
);
vi.mock('../logger/api.js', async () =>
  (await import('../../../testDir/mocks/logger.js')).createLoggerModuleMock({
    addLog: 'fn',
    LogType: { WARN: 'warn', ERROR: 'error', INFO: 'info', DEBUG: 'debug' },
  }),
);

// chrome API モック
const mockStorage: Record<string, any> = {};
const mockChrome = {
    storage: {
        local: {
            get: vi.fn(async (keys: string | string[] | Record<string, any> | null) => {
                if (keys === null) {
                    return { ...mockStorage };
                }
                const result: Record<string, any> = {};
                if (typeof keys === 'string') {
                    if (keys in mockStorage) result[keys] = mockStorage[keys];
                } else if (Array.isArray(keys)) {
                    for (const key of keys) {
                        if (key in mockStorage) result[key] = mockStorage[key];
                    }
                } else if (keys && typeof keys === 'object') {
                    for (const key of Object.keys(keys)) {
                        if (key in mockStorage) result[key] = mockStorage[key];
                    }
                }
                return result;
            }),
            set: vi.fn(async (data: Record<string, any>) => {
                Object.assign(mockStorage, data);
            })
        }
    }
};
(global as any).chrome = mockChrome;

import {
    checkRateLimit,
    getMonthlyUsage,
    recordUsage,
    getRateLimitMessage,
    checkUsageWarning,
    checkHardLimit,
    resetCounterLockForTesting,
    setClockForTesting,
    resetClockForTesting
} from '../aiUsageTracker.js';

// Fixed clock for deterministic rate-limit window assertions. The SUT reads
// time only through the injected clock, so window-boundary tests no longer
// depend on real elapsed time under load.
const FIXED_NOW = 1725456000000;

describe('aiUsageTracker', () => {

    beforeEach(() => {
        Object.keys(mockStorage).forEach(key => delete mockStorage[key]);
        // The repository tier caches getAll() for 1s; without this a value
        // resolved by an earlier test would leak into the next one.
        settingsRepository.clearCache();
        vi.clearAllMocks();
        resetCounterLockForTesting();
        resetClockForTesting();
        setClockForTesting(() => FIXED_NOW);
    });

    afterEach(() => {
        resetClockForTesting();
        resetCounterLockForTesting();
        vi.useRealTimers();
    });

    describe('checkRateLimit', () => {
        test('allows the first call', async () => {
            const result = await checkRateLimit();
            expect(result.allowed).toBe(true);
            expect(result.remaining).toBe(9);
        });

        test('tracks request counts within the window', async () => {
            mockStorage['ai_rate_limit_window_start'] = FIXED_NOW;
            mockStorage['ai_rate_limit_count'] = 5;

            const result = await checkRateLimit();
            expect(result.allowed).toBe(true);
            expect(result.remaining).toBe(4);
        });

        test('rejects calls at 10 or more', async () => {
            mockStorage['ai_rate_limit_window_start'] = FIXED_NOW;
            mockStorage['ai_rate_limit_count'] = 10;

            const result = await checkRateLimit();
            expect(result.allowed).toBe(false);
            expect(result.remaining).toBe(0);
        });

        test('resets after the window expires', async () => {
            // Seeded 61s before the injected clock: expiry is deterministic
            // and independent of real elapsed time under load.
            mockStorage['ai_rate_limit_window_start'] = FIXED_NOW - 61000;
            mockStorage['ai_rate_limit_count'] = 10;

            const result = await checkRateLimit();
            expect(result.allowed).toBe(true);
            expect(result.remaining).toBe(9);
            // A fresh window starts at the injected clock value.
            expect(mockStorage['ai_rate_limit_window_start']).toBe(FIXED_NOW);
            expect(result.resetTime).toBe(FIXED_NOW + 60000);
        });

        test('skips reset inside the window boundary', async () => {
            // 1s inside the 60s window: still counts against the cap.
            mockStorage['ai_rate_limit_window_start'] = FIXED_NOW - 59000;
            mockStorage['ai_rate_limit_count'] = 10;

            const result = await checkRateLimit();
            expect(result.allowed).toBe(false);
            expect(result.remaining).toBe(0);
            expect(result.resetTime).toBe(FIXED_NOW - 59000 + 60000);
        });

        // VULN-010 (CWE-362): concurrent calls must not lose increments on the
        // read-modify-write of the rate-limit counter. With max=1, exactly one
        // of two concurrent calls may be allowed. The storage doubles block on
        // a gate the test opens itself, so both callers are in flight before
        // any read or write lands — the interleaving is forced, not timed.
        test('VULN-010: blocks rate-limit bypass via concurrent calls', async () => {
            const origGet = mockChrome.storage.local.get;
            const origSet = mockChrome.storage.local.set;
            const setOrder: unknown[] = [];
            const storageGate = Promise.withResolvers<void>();
            mockChrome.storage.local.get = vi.fn(async (keys: any) => {
                await storageGate.promise;
                return origGet(keys);
            });
            mockChrome.storage.local.set = vi.fn(async (data: any) => {
                await storageGate.promise;
                setOrder.push(data['ai_rate_limit_count']);
                return origSet(data);
            });

            mockStorage[StorageKeys.AI_RATE_LIMIT_MAX] = 1; // legacy top-level path
            mockStorage[StorageKeys.AI_RATE_LIMIT_WINDOW_START] = FIXED_NOW;
            mockStorage[StorageKeys.AI_RATE_LIMIT_COUNT] = 0;

            const pending = Promise.all([checkRateLimit(), checkRateLimit()]);
            storageGate.resolve();
            const [a, b] = await pending;

            mockChrome.storage.local.get = origGet;
            mockChrome.storage.local.set = origSet;

            const allowed = [a, b].filter(r => r.allowed).length;
            expect(allowed).toBe(1);
            // The counter must reflect both increments (reach the cap of 1),
            // not a lost update back to 1.
            expect(mockStorage['ai_rate_limit_count']).toBe(1);
            // Serialization proof: the count write happened exactly once
            // (the denied call wrote nothing), in increment order.
            expect(setOrder).toEqual([1]);
        });

        test('starts from 0 when count is undefined', async () => {
            mockStorage['ai_rate_limit_window_start'] = FIXED_NOW;

            const result = await checkRateLimit();
            expect(result.allowed).toBe(true);
            expect(result.remaining).toBe(9);
        });

        // Legacy top-level pin: only pre-migration writes and fixtures land
        // here, so this path must keep resolving. The canonical blob path is
        // covered by the round-trip suite at the end of this file.
        test('honors a legacy top-level AI_RATE_LIMIT_MAX write', async () => {
            mockStorage[StorageKeys.AI_RATE_LIMIT_MAX] = 5;
            mockStorage[StorageKeys.AI_RATE_LIMIT_WINDOW_START] = FIXED_NOW;
            mockStorage[StorageKeys.AI_RATE_LIMIT_COUNT] = 5;

            const result = await checkRateLimit();
            expect(result.allowed).toBe(false);
            expect(result.remaining).toBe(0);
        });

        test('defaults to 10 when AI_RATE_LIMIT_MAX is unset', async () => {
            mockStorage['ai_rate_limit_window_start'] = FIXED_NOW;
            mockStorage['ai_rate_limit_count'] = 9;

            const result = await checkRateLimit();
            expect(result.allowed).toBe(true);
            expect(result.remaining).toBe(0);
        });
    });

    describe('getMonthlyUsage', () => {
        test('returns default monthly usage', async () => {
            const result = await getMonthlyUsage();
            expect(result.tokensSent).toBe(0);
            expect(result.tokensReceived).toBe(0);
            expect(result.requestCount).toBe(0);
        });

        test('returns stored usage', async () => {
            const now = new Date();
            const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            mockStorage['ai_usage_month'] = monthKey;
            mockStorage['ai_usage_tokens_sent'] = 1000;
            mockStorage['ai_usage_tokens_received'] = 2000;
            mockStorage['ai_usage_request_count'] = 5;

            const result = await getMonthlyUsage();
            expect(result.tokensSent).toBe(1000);
            expect(result.tokensReceived).toBe(2000);
            expect(result.requestCount).toBe(5);
        });

        test('resets when the month changes', async () => {
            mockStorage['ai_usage_month'] = '2020-01';
            mockStorage['ai_usage_tokens_sent'] = 9999;

            const result = await getMonthlyUsage();
            expect(result.tokensSent).toBe(0);
        });

        test('returns 0 when token counts are unset', async () => {
            const now = new Date();
            const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            mockStorage['ai_usage_month'] = monthKey;

            const result = await getMonthlyUsage();
            expect(result.tokensSent).toBe(0);
            expect(result.tokensReceived).toBe(0);
            expect(result.requestCount).toBe(0);
            expect(result.month).toBe(monthKey);
        });
    });

    describe('recordUsage', () => {
        test('records usage', async () => {
            await recordUsage(100, 200);

            expect(mockChrome.storage.local.set).toHaveBeenCalled();
        });

        test('adds to existing usage', async () => {
            const now = new Date();
            const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            mockStorage['ai_usage_month'] = monthKey;
            mockStorage['ai_usage_tokens_sent'] = 100;
            mockStorage['ai_usage_tokens_received'] = 200;

            await recordUsage(50, 50);

            const callArg = mockChrome.storage.local.set.mock.calls[0]![0];
            expect(callArg['ai_usage_tokens_sent']).toBe(150);
            expect(callArg['ai_usage_tokens_received']).toBe(250);
        });
    });

    describe('getRateLimitMessage', () => {
        test('returns the rate-limit message', () => {
            const message = getRateLimitMessage(FIXED_NOW + 30000);
            expect(message).toContain('Rate limit');
            expect(message).toContain('30 seconds');
        });

        test('computes seconds', () => {
            const message = getRateLimitMessage(FIXED_NOW + 5000);
            expect(message).toContain('5 seconds');
        });

        test('rounds remaining time up', () => {
            const message = getRateLimitMessage(FIXED_NOW + 5100);
            expect(message).toContain('6 seconds');
        });
    });

    describe('checkUsageWarning', () => {
        test('warns nothing at or below 1M tokens', async () => {
            const now = new Date();
            const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            mockStorage['ai_usage_month'] = monthKey;
            mockStorage['ai_usage_tokens_sent'] = 100000;
            mockStorage['ai_usage_tokens_received'] = 100000;

            const result = await checkUsageWarning();
            expect(result.warning).toBe(false);
        });

        test('warns above 1M tokens', async () => {
            const now = new Date();
            const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            mockStorage['ai_usage_month'] = monthKey;
            mockStorage['ai_usage_tokens_sent'] = 500000;
            mockStorage['ai_usage_tokens_received'] = 600000;

            const result = await checkUsageWarning();
            expect(result.warning).toBe(true);
            expect(result.message).toBeDefined();
        });

        test('warns nothing when MAX_MONTHLY_TOKENS is 0', async () => {
            const now = new Date();
            const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            mockStorage['ai_usage_month'] = monthKey;
            mockStorage['ai_usage_tokens_sent'] = 2000000;
            mockStorage['ai_usage_tokens_received'] = 2000000;
            mockStorage['max_monthly_tokens'] = 0;

            const result = await checkUsageWarning();
            expect(result.warning).toBe(false);
        });
    });

    describe('checkHardLimit', () => {
        test('skips blocking below the monthly cap', async () => {
            const now = new Date();
            const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            mockStorage['ai_usage_month'] = monthKey;
            mockStorage['ai_usage_tokens_sent'] = 20000;
            mockStorage['ai_usage_tokens_received'] = 20000;
            mockStorage['max_monthly_tokens'] = 50000;

            const result = await checkHardLimit(5000);
            expect(result.blocked).toBe(false);
        });

        test('blocks when projected usage exceeds the cap', async () => {
            const now = new Date();
            const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            mockStorage['ai_usage_month'] = monthKey;
            mockStorage['ai_usage_tokens_sent'] = 25000;
            mockStorage['ai_usage_tokens_received'] = 25000;
            mockStorage['max_monthly_tokens'] = 50000;

            const result = await checkHardLimit(200);
            expect(result.blocked).toBe(true);
            expect(result.message).toContain('Monthly token limit reached');
        });

        test('treats MAX_MONTHLY_TOKENS 0 as unlimited without blocking', async () => {
            const now = new Date();
            const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            mockStorage['ai_usage_month'] = monthKey;
            mockStorage['ai_usage_tokens_sent'] = 2000000;
            mockStorage['ai_usage_tokens_received'] = 2000000;
            mockStorage['max_monthly_tokens'] = 0;

            const result = await checkHardLimit(1000);
            expect(result.blocked).toBe(false);
        });

        test('defaults to 1M when MAX_MONTHLY_TOKENS is unset', async () => {
            const now = new Date();
            const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            mockStorage['ai_usage_month'] = monthKey;
            mockStorage['ai_usage_tokens_sent'] = 900000;
            mockStorage['ai_usage_tokens_received'] = 100000;

            const result = await checkHardLimit(1);
            expect(result.blocked).toBe(true);
        });
    });
});
// Seeds the usage counters for the CURRENT month so getMonthlyUsage() does
// not take its monthly-reset branch (which would zero the baseline).
function currentMonthKey(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
}

function seedUsage(sent: number, received: number, count: number): void {
  mockStorage['ai_usage_month'] = currentMonthKey();
  mockStorage['ai_usage_tokens_sent'] = sent;
  mockStorage['ai_usage_tokens_received'] = received;
  mockStorage['ai_usage_request_count'] = count;
  mockStorage['max_monthly_tokens'] = 1_000_000;
}

describe('VULN-002: provider-reported token counts must be validated', () => {
  beforeEach(() => {
    Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
  });

  it.each([
    { name: 'negative count (hard-limit suppression)', sent: -890_000, received: 0 },
    { name: 'NaN', sent: Number.NaN, received: Number.NaN },
    { name: 'Infinity', sent: Number.POSITIVE_INFINITY, received: 0 },
    { name: 'absurd magnitude (false-limit DoS)', sent: 9_999_999_999, received: 0 },
  ])('rejects/clamps $name without corrupting counters', async ({ sent, received }) => {
    seedUsage(1_000, 2_000, 5);

    await recordUsage(sent, received);

    const usage = await getMonthlyUsage();
    expect(Number.isFinite(usage.tokensSent)).toBe(true);
    expect(usage.tokensSent).toBeGreaterThanOrEqual(1_000); // never decreases
    expect(usage.tokensSent).toBeLessThanOrEqual(1_000 + 10_000_000); // bounded
    expect(usage.tokensReceived).toBeGreaterThanOrEqual(2_000);
  });

  it('negative counts never suppress the monthly hard limit', async () => {
    seedUsage(999_000, 0, 1);

    expect((await checkHardLimit()).blocked).toBe(false);

    await recordUsage(-890_000, -0);

    const usage = await getMonthlyUsage();
    expect(usage.tokensSent).toBeGreaterThanOrEqual(999_000);
  });

  it('still records legitimate provider counts', async () => {
    seedUsage(1_000, 2_000, 5);

    await recordUsage(1_234, 5_678);
    const usage = await getMonthlyUsage();
    expect(usage.tokensSent).toBe(2_234);
    expect(usage.tokensReceived).toBe(7_678);
  });
});

// Writer/reader mismatch fix (2026-09-22): the settings UI writes the limit
// into the 'settings' blob; the checker previously read only a top-level key
// nothing writes, so 0 = unlimited and every custom value were ignored.
describe('checkHardLimit — settings blob limit (writer/reader fix)', () => {
  beforeEach(() => {
    Object.keys(mockStorage).forEach((key) => delete mockStorage[key]);
  });

  const currentMonth = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  };

  test('honors 0 = unlimited stored in the settings blob', async () => {
    mockStorage['settings'] = { max_monthly_tokens: 0 };
    mockStorage['ai_usage_month'] = currentMonth();
    mockStorage['ai_usage_tokens_sent'] = 2_000_000;
    mockStorage['ai_usage_tokens_received'] = 2_000_000;

    const result = await checkHardLimit(1000);
    expect(result.blocked).toBe(false);
  });

  test('reads a custom blob limit instead of the 1,000,000 default', async () => {
    mockStorage['settings'] = { max_monthly_tokens: 1_500_000 };
    mockStorage['ai_usage_month'] = currentMonth();
    mockStorage['ai_usage_tokens_sent'] = 1_499_000;
    mockStorage['ai_usage_tokens_received'] = 0;

    const result = await checkHardLimit(2000); // 1,501,000 total
    expect(result.blocked).toBe(true);
    // Proves the blob value was used (the default would print 1,000,000).
    expect(result.message).toContain('1,500,000');
  });

  test('blob value wins over a stale top-level key', async () => {
    mockStorage['settings'] = { max_monthly_tokens: 0 };
    mockStorage['max_monthly_tokens'] = 500_000; // stale legacy write
    mockStorage['ai_usage_month'] = currentMonth();
    mockStorage['ai_usage_tokens_sent'] = 800_000;
    mockStorage['ai_usage_tokens_received'] = 0;

    const result = await checkHardLimit(0);
    expect(result.blocked).toBe(false); // blob's 0 (unlimited) must win
  });

  test('coerces a digit-string blob value (defensive legacy shape)', async () => {
    mockStorage['settings'] = { max_monthly_tokens: '2000000' };
    mockStorage['ai_usage_month'] = currentMonth();
    mockStorage['ai_usage_tokens_sent'] = 1_500_000;
    mockStorage['ai_usage_tokens_received'] = 0;

    const result = await checkHardLimit(0);
    expect(result.blocked).toBe(false); // 1.5M < 2M
  });
});

// Writer/reader mismatch fix (2026-09-28), same defect the 2026-09-22 fix
// repaired for MAX_MONTHLY_TOKENS: the recording-conditions UI saves
// AI_RATE_LIMIT_MAX through settingsRepository.setAll into the 'settings'
// blob, while checkRateLimit read only a top-level key nothing writes — every
// user-configured cap silently fell back to the 10/min default.
describe('checkRateLimit — settings blob limit (writer/reader fix)', () => {
  const DEFAULT_MAX = DEFAULT_SETTINGS[StorageKeys.AI_RATE_LIMIT_MAX] as number;

  beforeEach(() => {
    Object.keys(mockStorage).forEach((key) => delete mockStorage[key]);
    settingsRepository.clearCache();
    resetCounterLockForTesting();
    setClockForTesting(() => FIXED_NOW);
  });

  afterEach(() => {
    resetClockForTesting();
    resetCounterLockForTesting();
  });

  /** Puts the counter inside the open window at `count`. */
  function seedWindow(count: number): void {
    mockStorage[StorageKeys.AI_RATE_LIMIT_WINDOW_START] = FIXED_NOW;
    mockStorage[StorageKeys.AI_RATE_LIMIT_COUNT] = count;
  }

  test('round-trips a cap saved through settingsRepository.setAll', async () => {
    // Exactly the writer the dashboard uses (recordingConditionsSettings.ts).
    await settingsRepository.setAll({ [StorageKeys.AI_RATE_LIMIT_MAX]: 5 });
    expect(mockStorage['settings']).toMatchObject({ [StorageKeys.AI_RATE_LIMIT_MAX]: 5 });

    seedWindow(5);
    const result = await checkRateLimit();
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  test('round-tripped cap is not the default', async () => {
    await settingsRepository.setAll({ [StorageKeys.AI_RATE_LIMIT_MAX]: 5 });
    seedWindow(4);
    const result = await checkRateLimit();
    // A default of 10 would leave 5 remaining here.
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(0);
  });

  test('blob cap wins over a stale legacy top-level key', async () => {
    await settingsRepository.setAll({ [StorageKeys.AI_RATE_LIMIT_MAX]: 3 });
    mockStorage[StorageKeys.AI_RATE_LIMIT_MAX] = 20; // stale pre-migration write

    seedWindow(3);
    const result = await checkRateLimit();
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  test('resolves through SettingsRepository when only it can see the cap', async () => {
    // An authoritative but empty blob plus the migration backup: tiers 1 and 2
    // are blind here, so a non-default cap can only come from getAll()'s
    // backup restore — i.e. the dynamic import really runs.
    mockStorage['settings_migrated'] = true;
    mockStorage['settings'] = {};
    mockStorage['legacy_settings_backup_1000'] = {
      data: { [StorageKeys.AI_RATE_LIMIT_MAX]: 7 },
      createdAt: 1000,
    };

    seedWindow(7);
    const blocked = await checkRateLimit();
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  // MAX_MONTHLY_TOKENS treats 0 as unlimited; AI_RATE_LIMIT_MAX must not.
  // 0, a negative value and a non-finite number are equally unusable as a
  // cap. A digit string used to fall back too; PBI 2026-10-20-05 numericizes
  // it in both functions, so it is asserted separately below.
  it.each([
    { label: '0 (unlimited for MAX_MONTHLY_TOKENS, not here)', value: 0 },
    { label: 'a negative value', value: -3 },
    { label: 'Infinity', value: Number.POSITIVE_INFINITY },
    { label: 'NaN', value: Number.NaN },
  ])('falls back to the default for $label', async ({ value }) => {
    mockStorage['settings'] = { [StorageKeys.AI_RATE_LIMIT_MAX]: value };
    mockStorage[StorageKeys.AI_RATE_LIMIT_MAX] = value; // both tiers

    seedWindow(DEFAULT_MAX - 1);
    const atCap = await checkRateLimit();
    expect(atCap.allowed).toBe(true);
    expect(atCap.remaining).toBe(0);

    seedWindow(DEFAULT_MAX);
    const overCap = await checkRateLimit();
    expect(overCap.allowed).toBe(false);
    expect(overCap.remaining).toBe(0);
  });

  // PBI 2026-10-20-05 behavior change: the shared ladder numericizes digit
  // strings, so a string cap is honored instead of silently falling back to
  // the default the way the fallback cases above do. The pre-PBI code
  // returned the default for the same fixture.
  it('numericizes a digit-string cap instead of falling back to the default', async () => {
    mockStorage['settings'] = { [StorageKeys.AI_RATE_LIMIT_MAX]: '5' };
    mockStorage[StorageKeys.AI_RATE_LIMIT_MAX] = '5'; // both tiers

    seedWindow(5);
    const atCap = await checkRateLimit();
    expect(atCap.allowed).toBe(false);
    expect(atCap.remaining).toBe(0);
  });
});

// PBI 2026-10-20-05: getRateLimitMax and getMaxMonthlyTokens share one
// 3-tier read ladder (blob → legacy top-level → SettingsRepository). These
// tests pin the shared contract: the blob tier wins over a stale legacy key,
// the legacy tier is used when the blob is absent, every tier falls back to
// the default, and digit strings are numericized by BOTH functions
// (previously only getMaxMonthlyTokens' blob tier parsed them).
describe('settings read ladder (shared helper)', () => {
  beforeEach(() => {
    Object.keys(mockStorage).forEach((key) => delete mockStorage[key]);
    settingsRepository.clearCache();
    resetCounterLockForTesting();
    resetClockForTesting();
    setClockForTesting(() => FIXED_NOW);
  });

  afterEach(() => {
    resetClockForTesting();
    resetCounterLockForTesting();
  });

  /** Puts the rate counter inside the open window at `count`. */
  function seedWindow(count: number): void {
    mockStorage[StorageKeys.AI_RATE_LIMIT_WINDOW_START] = FIXED_NOW;
    mockStorage[StorageKeys.AI_RATE_LIMIT_COUNT] = count;
  }

  /** Seeds the monthly usage counters for the current month at `total`. */
  function seedMonthlyUsage(total: number): void {
    const n = new Date();
    mockStorage[StorageKeys.AI_USAGE_MONTH] =
      `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
    mockStorage[StorageKeys.AI_USAGE_TOKENS_SENT] = total;
    mockStorage[StorageKeys.AI_USAGE_TOKENS_RECEIVED] = 0;
  }

  describe('blob tier wins over a stale legacy key', () => {
    test('getRateLimitMax uses the blob cap', async () => {
      mockStorage['settings'] = { [StorageKeys.AI_RATE_LIMIT_MAX]: 3 };
      mockStorage[StorageKeys.AI_RATE_LIMIT_MAX] = 20; // stale pre-migration write

      seedWindow(3);
      const result = await checkRateLimit();
      // The blob cap of 3 denies at count 3; the stale legacy 20 would allow.
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });

    test('getMaxMonthlyTokens uses the blob cap', async () => {
      mockStorage['settings'] = { [StorageKeys.MAX_MONTHLY_TOKENS]: 100 };
      mockStorage[StorageKeys.MAX_MONTHLY_TOKENS] = 500; // stale legacy write

      seedMonthlyUsage(100);
      const result = await checkHardLimit(1); // 101 projected
      expect(result.blocked).toBe(true);
      // Proves the blob cap was used (the stale legacy 500 would not block).
      expect(result.message).toContain('100');
    });
  });

  describe('legacy top-level fallback when the blob is absent', () => {
    test('getRateLimitMax uses the legacy cap', async () => {
      mockStorage[StorageKeys.AI_RATE_LIMIT_MAX] = 5;

      seedWindow(5);
      const result = await checkRateLimit();
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });

    test('getMaxMonthlyTokens uses the legacy cap', async () => {
      mockStorage[StorageKeys.MAX_MONTHLY_TOKENS] = 100;

      seedMonthlyUsage(100);
      const result = await checkHardLimit(1);
      expect(result.blocked).toBe(true);
      expect(result.message).toContain('100');
    });
  });

  describe('digit strings are numericized by both functions', () => {
    test('getRateLimitMax numericizes a digit string in the blob', async () => {
      mockStorage['settings'] = { [StorageKeys.AI_RATE_LIMIT_MAX]: '5' };

      seedWindow(5);
      const result = await checkRateLimit();
      // The numericized cap of 5 denies at count 5; the pre-PBI fallback
      // (default 10) would have allowed the call.
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });

    test('getRateLimitMax numericizes a digit string in the legacy tier', async () => {
      mockStorage[StorageKeys.AI_RATE_LIMIT_MAX] = '5';

      seedWindow(5);
      const result = await checkRateLimit();
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });

    test('getMaxMonthlyTokens numericizes a digit string in the legacy tier', async () => {
      mockStorage[StorageKeys.MAX_MONTHLY_TOKENS] = '100';

      seedMonthlyUsage(100);
      const result = await checkHardLimit(1);
      // The numericized cap of 100 blocks at 101 projected; the pre-PBI
      // default (1,000,000) would not have blocked.
      expect(result.blocked).toBe(true);
      expect(result.message).toContain('100');
    });
  });

  describe('falls back to the default when no tier yields a value', () => {
    test('getRateLimitMax returns the default cap', async () => {
      seedWindow(9);
      const result = await checkRateLimit();
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(0);
    });

    test('getMaxMonthlyTokens returns the default cap', async () => {
      seedMonthlyUsage(900_000);
      const result = await checkHardLimit(100_001); // 1,000,001 projected
      expect(result.blocked).toBe(true);
      expect(result.message).toContain('1,000,000');
    });
  });
});
