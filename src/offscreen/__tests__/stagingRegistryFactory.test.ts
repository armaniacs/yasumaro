/**
 * stagingRegistryFactory.test.ts
 * Unit tests for the shared staging-registry shell (PBI 2026-12-05-08).
 * Covers the factory's own branches: the VULN-001 cap guard, the TTL
 * boundary, the VULN-039 fail-closed issuance (randomUUID unavailable,
 * validator self-check), the sweep protection set (exclude + registered +
 * non-staging names), the best-effort removeEntry contract, and the two
 * frozen evict/sweep timing policies.
 * Clock is injected (fake Date only); no real-time waits.
 */
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import {
  createStagingRegistry,
  type StagingRegistry,
} from '../opfsWorker/stagingRegistryFactory.js';

const T0 = 1_760_000_000_000;
const NAME_RE = /^tst_[A-Za-z0-9-]{36}\.db$/;
const TTL = 1_000;
const CAP = 3;
const FULL_MESSAGE = 'tst staging registry is full (3 live sessions); refusing';

interface Rec {
  createdAt: number;
}

function buildName(nonce: string): string {
  return `tst_${nonce}.db`;
}

function makeFakeDir(opts?: { failRemoveFor?: (name: string) => boolean }) {
  const files = new Map<string, unknown>();
  return {
    files,
    async removeEntry(name: string): Promise<void> {
      if (!files.has(name) || opts?.failRemoveFor?.(name)) {
        throw new Error(`removeEntry failed: ${name}`);
      }
      files.delete(name);
    },
    async *entries(): AsyncGenerator<[string, unknown]> {
      for (const [name, entry] of [...files]) yield [name, entry];
    },
  };
}

function makeShell(dir?: ReturnType<typeof makeFakeDir>): {
  shell: StagingRegistry<Rec>;
  dir: ReturnType<typeof makeFakeDir>;
} {
  const fakeDir = dir ?? makeFakeDir();
  const shell = createStagingRegistry<Rec>({
    namePattern: NAME_RE,
    validator: (name) => typeof name === 'string' && NAME_RE.test(name),
    maxSessions: CAP,
    ttl: TTL,
    nameLabel: 'tst staging',
    fullMessage: FULL_MESSAGE,
  });
  shell.setDirProviderForTesting(async () => fakeDir as never);
  return { shell, dir: fakeDir };
}

function issueAndRegister(shell: StagingRegistry<Rec>, createdAt: number): string {
  const name = shell.issueName(buildName);
  shell.registry.set(name, { createdAt });
  return name;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('issueName (VULN-039 fail-closed issuance)', () => {
  it('issues a name through the site builder that passes the validator', () => {
    const { shell } = makeShell();
    const name = shell.issueName(buildName);
    expect(name).toMatch(NAME_RE);
    expect(shell.registry.has(name)).toBe(false);
  });

  it('fails closed when crypto.randomUUID is unavailable (no predictable fallback)', () => {
    const { shell } = makeShell();
    vi.stubGlobal('crypto', {} as typeof crypto);
    expect(() => shell.issueName(buildName)).toThrow(
      /refusing to issue tst staging name/,
    );
  });

  it('throws when the assembled name fails the validator and registers nothing', () => {
    const { shell } = makeShell();
    expect(() => shell.issueName(() => 'yasumaro.db')).toThrow(
      /Issued tst staging name failed validation/,
    );
    expect(shell.registry.size).toBe(0);
  });
});

describe('assertRegistered (fail-closed name check)', () => {
  it('accepts a registry-issued name and throws for anything else', () => {
    const { shell } = makeShell();
    const name = issueAndRegister(shell, T0);
    expect(() => shell.assertRegistered(name)).not.toThrow();
    expect(() => shell.assertRegistered('yasumaro.db')).toThrow(
      /Unknown tst staging file/,
    );
    expect(() => shell.assertRegistered('../yasumaro.db')).toThrow(
      /Unknown tst staging file/,
    );
    // Well-formed shape but never issued by THIS registry.
    expect(() =>
      shell.assertRegistered('tst_3f2504e0-4f89-41d3-9a0c-0305e82c3301.db'),
    ).toThrow(/Unknown tst staging file/);
  });
});

describe('evictExpired (TTL boundary)', () => {
  it('evicts exactly the entries at or past the TTL and returns their count', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    const { shell } = makeShell();
    const boundary = issueAndRegister(shell, T0 + TTL - 1); // age TTL-1: survives
    const expired = issueAndRegister(shell, T0); // age exactly TTL: evicted

    vi.setSystemTime(T0 + TTL);
    expect(shell.evictExpired()).toBe(1);
    expect(shell.registry.has(boundary)).toBe(true);
    expect(shell.registry.has(expired)).toBe(false);
  });
});

describe('assertRegistryHasRoom (VULN-001 cap guard)', () => {
  it('passes below the cap and throws the full message at the cap', () => {
    const { shell } = makeShell();
    for (let i = 0; i < CAP; i++) issueAndRegister(shell, T0);
    expect(() => shell.assertRegistryHasRoom()).toThrow(FULL_MESSAGE);
    shell.registry.delete(shell.registry.keys().next().value!);
    expect(() => shell.assertRegistryHasRoom()).not.toThrow();
  });
});

describe('sweepOrphans (protection set + best-effort contract)', () => {
  it('removes only unregistered staging-pattern files and honors the exclude set', async () => {
    const { shell, dir } = makeShell();
    const live = issueAndRegister(shell, T0);
    dir.files.set(live, {});
    const excluded = 'tst_5f2504e0-4f89-41d3-9a0c-0305e82c3301.db';
    const orphan = 'tst_3f2504e0-4f89-41d3-9a0c-0305e82c3301.db';
    dir.files.set(excluded, {});
    dir.files.set(orphan, {});
    dir.files.set('yasumaro.db', {});

    const removed = await shell.sweepOrphans(new Set([excluded]));
    expect(removed).toEqual([orphan]);
    expect(dir.files.has(orphan)).toBe(false);
    expect(dir.files.has(excluded)).toBe(true);
    expect(dir.files.has(live)).toBe(true);
    // Non-staging files (e.g. the main DB) are never touched.
    expect(dir.files.has('yasumaro.db')).toBe(true);
  });

  it('swallows per-file removeEntry failures and keeps sweeping (best-effort)', async () => {
    const dir = makeFakeDir({
      failRemoveFor: (name) => name === 'tst_3f2504e0-4f89-41d3-9a0c-0305e82c3301.db',
    });
    const { shell } = makeShell(dir);
    const failing = 'tst_3f2504e0-4f89-41d3-9a0c-0305e82c3301.db';
    const succeeding = 'tst_4f2504e0-4f89-41d3-9a0c-0305e82c3302.db';
    dir.files.set(failing, {});
    dir.files.set(succeeding, {});

    const removed = await shell.sweepOrphans();
    expect(removed).toEqual([succeeding]);
    expect(dir.files.has(failing)).toBe(true);
    expect(dir.files.has(succeeding)).toBe(false);
  });

  it('ignores non-string directory entry names', async () => {
    const fakeDir = {
      files: new Map<unknown, unknown>([
        ['yasumaro.db', {}],
        [42, {}],
      ]),
      async removeEntry(name: string): Promise<void> {
        fakeDir.files.delete(name);
      },
      async *entries(): AsyncGenerator<[unknown, unknown]> {
        for (const [name, entry] of [...fakeDir.files]) yield [name, entry];
      },
    };
    const { shell } = makeShell(fakeDir as never);
    await expect(shell.sweepOrphans()).resolves.toEqual([]);
    expect(fakeDir.files.has(42)).toBe(true);
  });
});

describe('removeStagingFile (best-effort)', () => {
  it('resolves silently for a missing file and a transient FS error', async () => {
    const dir = makeFakeDir({ failRemoveFor: () => true });
    const { shell } = makeShell(dir);
    await expect(shell.removeStagingFile('tst_3f2504e0-4f89-41d3-9a0c-0305e82c3301.db')).resolves.toBeUndefined();
  });

  it('removes an existing file', async () => {
    const { shell, dir } = makeShell();
    const name = 'tst_3f2504e0-4f89-41d3-9a0c-0305e82c3301.db';
    dir.files.set(name, {});
    await shell.removeStagingFile(name);
    expect(dir.files.has(name)).toBe(false);
  });
});

describe('evictWithSweepAtCap (frozen archive timing)', () => {
  it('below cap: zero OPFS work — expired entries and orphan files stay', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    const { shell, dir } = makeShell();
    const expired = issueAndRegister(shell, T0);
    const orphan = 'tst_3f2504e0-4f89-41d3-9a0c-0305e82c3301.db';
    dir.files.set(expired, {});
    dir.files.set(orphan, {});

    vi.setSystemTime(T0 + TTL + 1);
    await shell.evictWithSweepAtCap();

    expect(shell.registry.has(expired)).toBe(true);
    expect(dir.files.has(expired)).toBe(true);
    expect(dir.files.has(orphan)).toBe(true);
  });

  it('at cap: evicts expired entries and sweeps their files in the same call', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    const { shell, dir } = makeShell();
    const expired = issueAndRegister(shell, T0);
    const live = issueAndRegister(shell, T0 + TTL - 1);
    const filler = issueAndRegister(shell, T0 + TTL - 1);
    dir.files.set(expired, {});
    dir.files.set(live, {});
    dir.files.set(filler, {});
    expect(shell.registry.size).toBe(CAP);

    vi.setSystemTime(T0 + TTL);
    await shell.evictWithSweepAtCap();

    expect(shell.registry.has(expired)).toBe(false);
    expect(dir.files.has(expired)).toBe(false);
    // The live sessions survive eviction and sweep.
    expect(shell.registry.has(live)).toBe(true);
    expect(dir.files.has(live)).toBe(true);
    expect(shell.registry.has(filler)).toBe(true);
    expect(dir.files.has(filler)).toBe(true);
  });

  it('at cap with nothing expired: no sweep runs (files untouched)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    const { shell, dir } = makeShell();
    for (let i = 0; i < CAP; i++) {
      const n = issueAndRegister(shell, T0);
      dir.files.set(n, {});
    }
    const orphan = 'tst_3f2504e0-4f89-41d3-9a0c-0305e82c3301.db';
    dir.files.set(orphan, {});

    // Age TTL-1: at cap, but nothing is evictable yet.
    vi.setSystemTime(T0 + TTL - 1);
    await shell.evictWithSweepAtCap();

    expect(dir.files.size).toBe(CAP + 1);
    expect(dir.files.has(orphan)).toBe(true);
  });
});

describe('evictDeleteOnlyThenSweep (frozen restore timing)', () => {
  it('below cap: sweeps orphan files unconditionally, expired entries stay protected', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    const { shell, dir } = makeShell();
    const expiredButRegistered = issueAndRegister(shell, T0);
    dir.files.set(expiredButRegistered, {});
    const orphan = 'tst_3f2504e0-4f89-41d3-9a0c-0305e82c3301.db';
    dir.files.set(orphan, {});

    vi.setSystemTime(T0 + TTL + 1);
    await shell.evictDeleteOnlyThenSweep();

    // No eviction below cap, so the registered (expired) file survives the
    // unconditional sweep via its registry protection.
    expect(shell.registry.has(expiredButRegistered)).toBe(true);
    expect(dir.files.has(expiredButRegistered)).toBe(true);
    expect(dir.files.has(orphan)).toBe(false);
  });

  it('at cap: the eviction deletes entries only and the sweep removes their files', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    const { shell, dir } = makeShell();
    const names: string[] = [];
    for (let i = 0; i < CAP; i++) {
      const n = issueAndRegister(shell, T0);
      dir.files.set(n, {});
      names.push(n);
    }

    vi.setSystemTime(T0 + TTL);
    await shell.evictDeleteOnlyThenSweep();

    for (const n of names) {
      expect(shell.registry.has(n)).toBe(false);
      expect(dir.files.has(n)).toBe(false);
    }
  });
});

describe('resetForTesting', () => {
  it('clears the registry and the dir provider seam', async () => {
    const { shell, dir } = makeShell();
    issueAndRegister(shell, T0);
    shell.resetForTesting();
    expect(shell.registry.size).toBe(0);

    // The old provider is gone: a fresh provider drives a fresh dir.
    const freshDir = makeFakeDir();
    const orphan = 'tst_3f2504e0-4f89-41d3-9a0c-0305e82c3301.db';
    freshDir.files.set(orphan, {});
    shell.setDirProviderForTesting(async () => freshDir as never);
    const removed = await shell.sweepOrphans();
    expect(removed).toEqual([orphan]);
    expect(dir.files.size).toBe(0);
  });
});
