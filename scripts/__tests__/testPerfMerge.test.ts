/**
 * testPerfMerge.test.ts
 *
 * Pins the union rules for sharded `test:perf` runs. The budget this feeds is a
 * count over the whole unit suite, so the merge must count every file exactly
 * once: a duplicate inflates the count (false failure), and a dropped file
 * deflates it (a gate that passes while the suite grew).
 */
import { describe, it, expect } from 'vitest';
import { mergePayloads } from '../test-perf/merge.mjs';

const entry = (name: string, startTime: number, endTime: number, tests = 1) => ({
  name,
  startTime,
  endTime,
  assertionResults: Array.from({ length: tests }, () => ({ status: 'passed', duration: 1 })),
});

describe('mergePayloads', () => {
  it('unions the files of every shard', () => {
    const merged = mergePayloads([
      { testResults: [entry('/repo/a.test.ts', 0, 100)], numFailedTests: 0, numFailedTestSuites: 0 },
      { testResults: [entry('/repo/b.test.ts', 0, 200)], numFailedTests: 0, numFailedTestSuites: 0 },
    ]);

    expect(merged.fileCount).toBe(2);
    expect(merged.payload.testResults.map((r: { name: string }) => r.name)).toEqual([
      '/repo/a.test.ts',
      '/repo/b.test.ts',
    ]);
  });

  it('counts a file once when a stale unsharded raw file is merged alongside the shards', () => {
    const shared = entry('/repo/a.test.ts', 0, 100);
    const merged = mergePayloads([
      { testResults: [shared] },
      { testResults: [{ ...shared }, entry('/repo/b.test.ts', 0, 50)] },
    ]);

    // Five DOM env files double counted would fail the budget for a reason that
    // does not exist in the suite.
    expect(merged.fileCount).toBe(2);
  });

  it('sums failures across shards so a red shard cannot be averaged away', () => {
    const merged = mergePayloads([
      { testResults: [entry('/repo/a.test.ts', 0, 10)], numFailedTests: 0, numFailedTestSuites: 0 },
      { testResults: [entry('/repo/b.test.ts', 0, 10)], numFailedTests: 2, numFailedTestSuites: 1 },
    ]);

    expect(merged.payload.numFailedTests).toBe(2);
    expect(merged.payload.numFailedTestSuites).toBe(1);
  });

  it('reports the longest shard as the wall, not the span between two runners', () => {
    // Shard clocks are unrelated epochs: a min/max across shards would report
    // hours. The longest shard (300ms) is the meaningful figure.
    const merged = mergePayloads([
      { testResults: [entry('/repo/a.test.ts', 1_000, 1_300)] },
      { testResults: [entry('/repo/b.test.ts', 9_000_000, 9_000_050)] },
    ]);

    expect(merged.wallOverrideMs).toBe(300);
  });

  it('rejects an empty merge instead of reporting an empty suite as within budget', () => {
    expect(() => mergePayloads([])).toThrow(/no shard payloads/);
  });
});
