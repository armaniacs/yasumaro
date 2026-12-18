#!/usr/bin/env node

/**
 * Per-file cost report for the unit suite, gated against a checked-in budget.
 *
 * The suite is bound by per-file fixed cost, not by test count: 907 files each
 * pay a fork, an environment, the setup file and a transform. That makes the
 * file count — and any fixed sleep inside a file — the thing worth budgeting.
 *
 * Writes bench/reports/test-perf.md and fails when the measured totals exceed
 * bench/baselines/test-perf.budget.json. Run it before adding test files.
 *
 * What the JSON reporter can and cannot measure: `startTime`/`endTime` bracket
 * the test phase only, so the per-file numbers below exclude the environment,
 * transform, import and setup cost that the ADR puts at ~74% of the run. Wall
 * is the only figure that includes it, and wall is also what the suite is least
 * stable in, so the pass/fail decision is made on the machine-independent
 * metrics and wall is reported alongside. See the budget block at the bottom.
 *
 * See dev-docs/ADR/2026-09-26-test-suite-execution-time-contract.md
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergePayloads } from './merge.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const REPORT_DIR = join(ROOT, 'bench', 'reports');
const REPORT_PATH = join(REPORT_DIR, 'test-perf.md');
const BUDGET_PATH = join(ROOT, 'bench', 'baselines', 'test-perf.budget.json');

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
}

/**
 * Sharding exists so CI can split the suite across runners (each runner has 4
 * vCPU; one suite at 3 workers takes ~200s there, two shards take ~110s each).
 * A shard measures only its own files, so it must NOT judge the budget: the
 * gate is a count (DOM env files) over the whole suite, and a half-suite count
 * would pass trivially. Shards write a per-shard raw file; `--merge-dir`
 * unions them and judges the budget exactly as an unsharded run does.
 */
const args = process.argv.slice(2);
const shardFlag = args.find((a) => a.startsWith('--shard='));
const mergeFlag = args.find((a) => a.startsWith('--merge-dir='));

function parseShard(value) {
  const match = /^(\d+)\/(\d+)$/.exec(value ?? '');
  if (!match) {
    console.error(`test-perf: --shard must look like 1/2, got "${value}"`);
    process.exit(1);
  }
  const index = Number(match[1]);
  const total = Number(match[2]);
  if (index < 1 || index > total) {
    console.error(`test-perf: shard ${index} is outside 1..${total}`);
    process.exit(1);
  }
  return { index, total };
}

const shard = shardFlag ? parseShard(shardFlag.slice('--shard='.length)) : null;
const mergeDir = mergeFlag ? resolve(ROOT, mergeFlag.slice('--merge-dir='.length)) : null;
// No leading dot: upload-artifact ignores hidden files by default, and an
// artifact that silently uploads nothing makes the gate below a no-op. That is
// exactly what happened on the first sharded CI run.
const RAW_NAME = shard ? `test-perf-raw-${shard.index}-of-${shard.total}.json` : 'test-perf-raw.json';
const raw = join(REPORT_DIR, RAW_NAME);
// Only a measuring run creates the report directory. A merge reads what the
// artifact download put there, so a typo'd path must fail instead of being
// created empty and reporting "nothing to merge" against the wrong directory.
if (!mergeDir) mkdirSync(REPORT_DIR, { recursive: true });

const cores = os.availableParallelism();
// Sampled before the run on purpose. The suite saturates every core for its
// whole duration, so a reading taken afterwards is dominated by this run's own
// load and would report "busy" on an idle machine — which is how the gate came
// to never reach a verdict. ADR R5 asks for the load on both sides of the run.
const loadBefore = os.loadavg()[0];
const contendedBefore = loadBefore > cores;

/**
 * Load every raw file in `dir` and union them into one JSON-reporter-shaped
 * payload. The union rules live in merge.mjs so they can be unit-tested; the
 * per-shard wall spans are kept separately because `startTime`/`endTime` are
 * wall-clock epochs from different machines.
 */
function loadMergedPayload(dir) {
  const shown = relative(ROOT, dir);
  const label = shown.startsWith('..') ? dir : shown;
  let entries;
  try {
    entries = readdirSync(dir);
  } catch (error) {
    console.error(`test-perf: cannot read ${label}: ${error.message}`);
    process.exit(1);
  }
  const names = entries
    .filter((name) => /^test-perf-raw.*\.json$/.test(name))
    .sort();
  if (names.length === 0) {
    console.error(`test-perf: no test-perf-raw*.json under ${label} — nothing to merge`);
    process.exit(1);
  }
  const merged = mergePayloads(names.map((name) => JSON.parse(readFileSync(join(dir, name), 'utf8'))));
  return { ...merged, shards: names.length };
}

let payload;
let wallOverrideMs = null;
let mergedShardCount = 0;

if (mergeDir) {
  if (shard) {
    console.error('test-perf: --merge-dir and --shard are mutually exclusive');
    process.exit(1);
  }
  const merged = loadMergedPayload(mergeDir);
  payload = merged.payload;
  wallOverrideMs = merged.wallOverrideMs;
  mergedShardCount = merged.shards;
  console.log(`test-perf: merged ${mergedShardCount} shard file(s) from ${relative(ROOT, mergeDir)}`);
} else {
  const run = spawnSync(
    'npx',
    ['vitest', 'run', '--reporter=json', `--outputFile=${raw}`, ...(shard ? [`--shard=${shard.index}/${shard.total}`] : [])],
    {
      cwd: ROOT,
      stdio: ['ignore', 'inherit', 'inherit'],
      shell: process.platform === 'win32',
    },
  );

  if (run.status !== 0) {
    console.error('test-perf: vitest run failed; budget not evaluated');
    process.exit(run.status ?? 1);
  }

  payload = JSON.parse(readFileSync(raw, 'utf8'));
  if (shard) {
    console.log(
      `test-perf: shard ${shard.index}/${shard.total} measured ${payload.numTotalTests ?? 0} tests; budget judged on the merged run`,
    );
  }
}

const files = (payload.testResults ?? [])
  .map((entry) => {
    const assertions = entry.assertionResults ?? [];
    const assertionMs = assertions.reduce((sum, a) => sum + (a.duration ?? 0), 0);
    const start = entry.startTime ?? 0;
    const end = entry.endTime ?? 0;
    return {
      file: relative(ROOT, entry.name),
      // Kept so the environment classifier below can read the file back from
      // disk; the JSON reporter exposes no environment field.
      abs: entry.name,
      // The reporter derives startTime/endTime from the individual test tasks
      // (min start, max start+duration), so this span is the test phase plus
      // inter-test gaps — NOT the file lifecycle. Measured: summed span 84.67ms
      // against summed assertion durations 84.07ms, a 0.6ms delta that
      // reproduces the ADR's full-suite figures (87.6s vs 87.0s). Environment,
      // transform, import and the shared setup file all fall outside it.
      ms: Math.max(0, end - start),
      assertionMs,
      tests: assertions.length,
      failed: assertions.filter((a) => a.status === 'failed').length,
      start,
      end,
    };
  })
  .sort((a, b) => b.ms - a.ms);

// The JSON reporter has no totalTime field; wall is the span from the earliest
// file start to the latest file end.
const wallMs =
  wallOverrideMs ??
  (files.length > 0 ? Math.max(...files.map((f) => f.end)) - Math.min(...files.map((f) => f.start)) : 0);

const totalMs = files.reduce((s, f) => s + f.ms, 0);
const assertionTotalMs = files.reduce((s, f) => s + f.assertionMs, 0);
const sorted = files.map((f) => f.ms).sort((a, b) => a - b);
const top10Ms = files.slice(0, 10).reduce((s, f) => s + f.ms, 0);
const failures = (payload.numFailedTests ?? 0) + (payload.numFailedTestSuites ?? 0);

// Fixed cost is not uniform per file: the ADR measures isolated/node at 40ms per
// file and isolated/jsdom at 147ms (environment alone 81% of the jsdom figure,
// ~106ms of it jsdom construction). A raw file count prices those the same, so
// the jsdom subset is classified and gated on its own — also a count, so it
// stays machine-independent like the total.
//
// The classifier mirrors testPartition.ts (an environment docblock is what makes
// a file jsdom; the config default is node) and is deliberately over-inclusive
// in the same way: any jsdom docblock anywhere in the file counts.
const JSDOM_DOCBLOCK = /@(?:vitest|jest)-environment\s+jsdom/;
// Since the 2026-11-19 wasm-quickjs-dom migration (ADR 2026-09-26 entry), the
// per-file fixed-cost driver is ANY per-file DOM environment, so the gate
// counts both jsdom and wasm-quickjs-dom docblocks as DOM env files.
const WASM_DOCBLOCK = /@(?:vitest|jest)-environment[ \t]+wasm-quickjs-dom/;

function readEnvSource(absPath) {
  try {
    return readFileSync(absPath, 'utf8');
  } catch (e) {
    // Every classified file just ran, so an unreadable one means the workspace
    // changed under the run. Failing loudly beats silently under-counting the
    // gate.
    console.error(`test-perf: cannot read ${absPath} to classify its environment: ${e.message}`);
    process.exit(1);
  }
}

let jsdomFiles = 0;
let domFiles = 0;
for (const f of files) {
  const src = readEnvSource(f.abs);
  const isJsdom = JSDOM_DOCBLOCK.test(src);
  if (isJsdom) jsdomFiles += 1;
  if (isJsdom || WASM_DOCBLOCK.test(src)) domFiles += 1;
}

const measured = {
  files: files.length,
  jsdomFiles,
  domFiles,
  tests: files.reduce((s, f) => s + f.tests, 0),
  totalMs: Math.round(totalMs),
  assertionTotalMs: Math.round(assertionTotalMs),
  p50Ms: Math.round(percentile(sorted, 0.5)),
  p95Ms: Math.round(percentile(sorted, 0.95)),
  top10Ms: Math.round(top10Ms),
  wallMs: Math.round(wallMs),
  failed: failures,
};

const rows = files
  .slice(0, 25)
  .map((f, i) => `| ${i + 1} | ${f.file} | ${f.tests} | ${f.ms} | ${f.assertionMs} |`)
  .join('\n');

const report = [
  '# Unit test per-file cost',
  '',
  'Generated by `npm run test:perf`. Budget: `bench/baselines/test-perf.budget.json`.',
  '',
  ...(mergedShardCount > 0
    ? [
        `Merged from ${mergedShardCount} shard file(s): the counts and times below cover the union of`,
        'the shards, so the budget is judged on the whole suite. `wall` is the longest shard, not the',
        'sum of them.',
        '',
      ]
    : shard
      ? [
          `Shard ${shard.index}/${shard.total}: this file describes one shard, so the budget is NOT`,
          'judged here. The gate job merges every shard raw file with `--merge-dir`.',
          '',
        ]
      : []),
  'Both time columns cover the TEST PHASE ONLY. The JSON reporter has no span',
  'that reaches a file lifecycle, so the per-file fixed cost the ADR puts at',
  '~74% of the run (environment, transform, import, the shared setup file) is',
  'NOT in any number here. That cost is held down by the file-count gate, which',
  'is the only machine-independent one; the time figures below are reported for',
  'a human to read and are not what fails the build.',
  '',
  '## Totals',
  '',
  `- files: ${measured.files}`,
  `- DOM env files (jsdom + wasm-quickjs-dom): ${measured.domFiles}`,
  `- jsdom files: ${measured.jsdomFiles}`,
  `- tests: ${measured.tests}`,
  `- wall: ${(measured.wallMs / 1000).toFixed(2)}s (advisory; includes fixed cost, but is machine-dependent)`,
  `- summed per-file test phase: ${(measured.totalMs / 1000).toFixed(2)}s`,
  `- summed assertion durations: ${(measured.assertionTotalMs / 1000).toFixed(2)}s`,
  `- p50 per file: ${measured.p50Ms}ms`,
  `- p95 per file: ${measured.p95Ms}ms`,
  `- top 10 files: ${(measured.top10Ms / 1000).toFixed(2)}s`,
  `- failed tests / suites: ${failures}`,
  '',
  '## Slowest files',
  '',
  '| # | file | tests | per file (ms) | tests only (ms) |',
  '|---|------|-------|----------------|-----------------|',
  rows,
  '',
].join('\n');

writeFileSync(REPORT_PATH, report);
console.log(`test-perf: wrote ${relative(ROOT, REPORT_PATH)}`);

if (failures > 0) {
  console.error('test-perf: the suite has failures; fix those before judging the budget');
  process.exit(1);
}

// A shard sees only its own files, so a count gate judged here would pass
// trivially (half the suite is half the DOM files). The merge job owns the
// verdict; this run only has to be green and produce its raw file.
if (shard) {
  console.log(`test-perf: shard ${shard.index}/${shard.total} wrote ${relative(ROOT, raw)}; budget judged after merge`);
  process.exit(0);
}

const budget = JSON.parse(readFileSync(BUDGET_PATH, 'utf8')).budget;

// ADR R4 (2026-10-18): only a count gates. A total price would charge a
// 40ms isolated/node file the same as a 147ms isolated/jsdom file, and under the
// one-assertion-per-file rule the total only grows, so the gate ratcheted
// continuously (930 -> 1060 -> 1062 -> 1093). The total is still measured and
// printed as an advisory, so growth stays visible without stopping cheap tests.
//
// Since the 2026-11-19 wasm-quickjs-dom migration the fixed-cost driver is any
// per-file DOM environment, so the gate counts DOM env files (jsdom or
// wasm-quickjs-dom docblocks): adding a DOM file is a deliberate decision
// whichever implementation it uses (ADR 2026-09-26, 2026-11-19 entry).
const loadIndependentGates = [
  ['DOM env files', measured.domFiles, budget.gates.domFileCount],
];

// ADR R4: refuse to judge on a busy machine. The per-file times inflate 3-5x
// under contention, so comparing them to a budget here would fail a correct
// implementation — and the only remedy left would be raising the budget, which
// is the coping gradient R4 exists to prevent. The count gates below are
// machine-independent and are judged either way.
//
// Only the BEFORE sample decides. R5 asks for a before/after pair and to
// discard on a delta >= 1, but a suite that saturates every core for its whole
// duration always produces such a delta: measured on an idle machine here,
// load went 3.0 -> 14.3 across one run, so the literal rule discards every
// measurement and the gate never reaches a verdict — the same dead-gate failure
// R4 was written to fix. The after-sample is still read, because a machine that
// was already busy and stayed busy is worth reporting.
const loadAfter = os.loadavg()[0];
if (contendedBefore) {
  console.log(
    `test-perf: load average was ${loadBefore.toFixed(1)} over ${cores} cores before the run (${loadAfter.toFixed(1)} after) — machine is busy, budget not judged`
  );
  console.log('test-perf: per-file times inflate 3-5x under load; re-run on an idle machine');
  let breachedUnderLoad = false;
  for (const [label, actual, limit] of loadIndependentGates) {
    const over = actual > limit;
    if (over) breachedUnderLoad = true;
    console.log(
      `  ${over ? 'OVER ' : 'ok   '}${label} (load-independent): ${Math.round(actual)} / ${limit} (${limit > 0 ? ((actual / limit) * 100).toFixed(0) : 'n/a'}%)`
    );
  }
  if (breachedUnderLoad) {
    console.error('test-perf: a load-independent budget is exceeded regardless of load');
    process.exit(1);
  }
  process.exit(0);
}

// Counts are the only gated metrics. The time figures are calibrated on one
// 8-core laptop; a 4-vCPU CI runner at a pinned 3 workers has a different
// per-core speed, and `p95`/`top10` additionally absorb shared-VM scheduling
// noise. A routine runner difference would otherwise fail `validate`, and since
// `build` declares `needs: validate` it would block the build artifact too.
//
// `file count` alone prices every file the same, but the ADR measures isolated
// /node at 40ms and isolated/jsdom at 147ms per file, with the wasm-quickjs-dom
// environment measured between the two. Counting DOM env files (jsdom or
// wasm-quickjs-dom) puts the ratchet on that difference: adding cheap
// node/shared tests stays free while adding a DOM file is a deliberate
// decision. See ADR 2026-09-26 (R4 and the 2026-11-19 entry).
const gates = loadIndependentGates;
const advisories = [
  ['file count', measured.files, budget.reference.fileCount],
  ['total test phase', measured.totalMs, budget.reference.totalFileMs],
  ['p95 per file', measured.p95Ms, budget.reference.p95FileMs],
  ['top 10 files', measured.top10Ms, budget.reference.top10Ms],
];

let breached = false;
for (const [label, actual, limit] of gates) {
  const over = actual > limit;
  if (over) breached = true;
  const pct = limit > 0 ? ((actual / limit) * 100).toFixed(0) : 'n/a';
  console.log(`  ${over ? 'OVER ' : 'ok   '}${label}: ${Math.round(actual)} / ${limit} (${pct}%)  [gated]`);
}
for (const [label, actual, limit] of advisories) {
  const over = actual > limit;
  const pct = limit > 0 ? ((actual / limit) * 100).toFixed(0) : 'n/a';
  console.log(`  ${over ? 'over' : 'ok  '}${label}: ${Math.round(actual)} / ${limit} (${pct}%)  [advisory]`);
}

console.log(`  info  wall: ${(measured.wallMs / 1000).toFixed(1)}s over ${cores} cores (advisory, machine-dependent)`);
console.log('  info  per-file fixed cost is not measurable by the JSON reporter; the count gates stand in for it');

if (breached) {
  console.error('test-perf: budget exceeded. Either the suite grew, or the budget needs a deliberate raise.');
  process.exit(1);
}
console.log('test-perf: within budget');
