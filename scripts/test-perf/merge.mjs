/**
 * merge.mjs — union the per-shard Vitest JSON reports used by test:perf.
 *
 * WHY this exists: CI shards the unit suite across runners, but the budget gate
 * in `bench/baselines/test-perf.budget.json` is a count over the WHOLE suite
 * (DOM env files). A shard that judged the budget would compare half the suite
 * against the full limit and pass trivially — the same dead-gate failure the
 * budget's ADR was written to prevent. So shards only measure, and this module
 * turns N measurements into the one payload the gate understands.
 *
 * Kept separate from report.mjs (which shells out to vitest on import) so the
 * union rules are unit-testable.
 */

/**
 * Union Vitest JSON reporter payloads.
 *
 * Files are deduplicated by absolute path: a leftover unsharded raw file in the
 * artifact directory, or a retried shard, must not count a file twice. The
 * gated metric is a count, so a duplicate would read as suite growth and fail
 * the budget for the wrong reason.
 *
 * @param {Array<object>} payloads parsed JSON reporter outputs
 * @returns {{ payload: object, wallOverrideMs: number, fileCount: number }}
 */
export function mergePayloads(payloads) {
  if (!Array.isArray(payloads) || payloads.length === 0) {
    throw new Error('mergePayloads: no shard payloads to merge');
  }

  const byPath = new Map();
  let numFailedTests = 0;
  let numFailedTestSuites = 0;

  for (const payload of payloads) {
    numFailedTests += payload.numFailedTests ?? 0;
    numFailedTestSuites += payload.numFailedTestSuites ?? 0;
    for (const entry of payload.testResults ?? []) {
      if (!byPath.has(entry.name)) byPath.set(entry.name, entry);
    }
  }

  const testResults = [...byPath.values()];

  // `startTime`/`endTime` are wall-clock epochs from different machines, so a
  // min/max across shards measures the gap between runners, not a run. The
  // longest shard is the wall a shard actually took, and wall is advisory here
  // anyway.
  const wallOverrideMs = Math.max(
    0,
    ...payloads.map((payload) => {
      const results = payload.testResults ?? [];
      if (results.length === 0) return 0;
      const start = Math.min(...results.map((r) => r.startTime ?? 0));
      const end = Math.max(...results.map((r) => r.endTime ?? 0));
      return end - start;
    }),
  );

  return {
    payload: { testResults, numFailedTests, numFailedTestSuites },
    wallOverrideMs,
    fileCount: testResults.length,
  };
}
