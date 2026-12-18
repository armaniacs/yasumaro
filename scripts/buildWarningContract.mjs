/**
 * buildWarningContract.mjs
 *
 * WHY: `wxt build` prints two warnings that this project's own design makes
 * unavoidable, so every contributor has to re-derive that they are expected:
 *   1. `entrypoints/opfs-worker.ts` is Firefox-only (`include: ['firefox']`),
 *      so WXT reports it as "skipped" on chromium and edge. Building it there
 *      would put a ~10MB duplicate of the storage worker into dist.
 *   2. `background.js` (and the options chunk) exceed rolldown's 500 kB
 *      default because background is a single-file IIFE by construction
 *      (wxt.config.ts `codeSplitting = false`).
 *
 * Left as free text, that noise normalizes: a genuinely new warning (a dropped
 * entrypoint, a runaway chunk) slips through the same lines. This module turns
 * "which warnings are expected" into data with a reason and enforces both
 * directions:
 *   - a warning that is not listed fails the build
 *   - a listed warning that stopped appearing also fails (a stale entry would
 *     normalize the next real occurrence)
 * Chunk sizes are checked numerically against per-pattern budgets because the
 * warning text does not name the offending file.
 */

/** rolldown's default chunk warning threshold, restated for the parser. */
const CHUNK_WARNING_TEXT = 'Some chunks are larger than 500 kB after minification';

/** Header WXT uses when an entrypoint is excluded by its browser `include`. */
const SKIPPED_HEADER = 'The following entrypoints have been skipped:';

/**
 * Warnings this project accepts, keyed by the id `parseBuildWarnings` emits.
 * `targets` uses the dist target names (`chromium` / `edge` / `firefox`).
 */
export const EXPECTED_BUILD_WARNINGS = [
  {
    id: 'entrypoint-skipped:opfs-worker',
    targets: ['chromium', 'edge'],
    reason:
      "entrypoints/opfs-worker.ts is a Firefox-only unlisted script (include: ['firefox']); chromium/edge host the same worker in the offscreen document, so building it again would duplicate ~10MB into dist.",
  },
  {
    id: 'chunk-size-over-limit',
    targets: ['chromium', 'edge', 'firefox'],
    reason:
      'background builds as a single-file IIFE (wxt.config.ts codeSplitting=false) and the options chunk also exceeds the 500 kB default; CHUNK_BUDGETS below holds the numeric ceilings.',
  },
];

/**
 * Default per-file ceiling for built JS. Anything above the rolldown warning
 * threshold needs an explicit entry with a reason, so "over the default" is a
 * recorded decision instead of a warning nobody reads.
 */
export const DEFAULT_CHUNK_BUDGET_BYTES = 500_000;

/**
 * Per-file chunk budgets. Measured values (2026-12) and roughly 11% headroom:
 *   background.js  chromium 576 kB / edge 575 kB / firefox 883 kB
 *   options chunk  522 kB (hashed name, matched by prefix)
 *   opfs-worker.js firefox 576 kB
 */
export const CHUNK_BUDGETS = [
  {
    file: /^background\.js$/,
    targets: ['chromium', 'edge'],
    maxBytes: 640_000,
    reason: 'single-file IIFE background carrying the whole storage/AI graph (measured 576 kB)',
  },
  {
    file: /^background\.js$/,
    targets: ['firefox'],
    maxBytes: 980_000,
    reason: 'Firefox background inlines the in-page offscreen storage graph (measured 883 kB)',
  },
  {
    file: /^opfs-worker\.js$/,
    targets: ['firefox'],
    maxBytes: 640_000,
    reason: 'Firefox storage worker bundle (measured 576 kB)',
  },
  {
    file: /^chunks\/options-[^/]+\.js$/,
    maxBytes: 580_000,
    reason: 'dashboard options chunk, hashed name (measured 522 kB)',
  },
];

const ANSI_PATTERN = /\u001b\[[0-9;?]*[A-Za-z]/g;

/** Strip terminal escape sequences so the parser sees stable text. */
export function stripAnsi(text) {
  return String(text).replace(ANSI_PATTERN, '');
}

/**
 * Extract the warnings a build produced as stable ids.
 *
 * @param {string} output combined stdout + stderr of `wxt build`
 * @returns {string[]} ids: `entrypoint-skipped:<name>`, `chunk-size-over-limit`,
 *   or `unexpected:<text>` for anything the contract does not know yet
 */
export function parseBuildWarnings(output) {
  const lines = stripAnsi(output).split(/\r?\n/);
  const found = new Set();

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];

    if (line.includes(SKIPPED_HEADER)) {
      let next = index + 1;
      let names = 0;
      while (next < lines.length && /^\s*-\s+\S/.test(lines[next])) {
        found.add(`entrypoint-skipped:${lines[next].replace(/^\s*-\s+/, '').trim()}`);
        names += 1;
        next += 1;
      }
      // A header with no names is a WXT regression: surface it, do not pass.
      if (names === 0) found.add(`unexpected:${SKIPPED_HEADER}`);
      index = next - 1;
      continue;
    }

    const viteMarker = line.indexOf('(!)');
    if (viteMarker !== -1) {
      const text = line.slice(viteMarker + '(!)'.length).trim();
      found.add(text.startsWith(CHUNK_WARNING_TEXT) ? 'chunk-size-over-limit' : `unexpected:${text}`);
      continue;
    }

    if (/^\s*WARN\s/.test(line)) {
      found.add(`unexpected:${line.replace(/^\s*WARN\s+/, '').trim()}`);
    }
  }

  return [...found];
}

/**
 * Compare the warnings a build produced against the allowlist for its target.
 *
 * @param {{ target: string, warnings: string[] }} input
 * @returns {{ ok: boolean, unexpected: string[], missing: string[] }}
 */
export function checkWarningContract({ target, warnings }) {
  const expected = EXPECTED_BUILD_WARNINGS.filter((entry) => entry.targets.includes(target));
  const expectedIds = new Set(expected.map((entry) => entry.id));
  const actualIds = new Set(warnings);

  return {
    ok: warnings.every((id) => expectedIds.has(id)) && expected.every((entry) => actualIds.has(entry.id)),
    unexpected: warnings.filter((id) => !expectedIds.has(id)),
    missing: expected.map((entry) => entry.id).filter((id) => !actualIds.has(id)),
  };
}

/** Normalize separators so budgets match on every platform. */
export function normalizeChunkPath(path) {
  return String(path).replace(/\\/g, '/');
}

function budgetFor(target, path) {
  return CHUNK_BUDGETS.find(
    (budget) => (!budget.targets || budget.targets.includes(target)) && budget.file.test(path),
  );
}

/**
 * Check built JS files against their ceilings.
 *
 * @param {{ target: string, files: Array<{ path: string, bytes: number }> }} input
 * @returns {{ ok: boolean, violations: Array<{ path: string, bytes: number, maxBytes: number, reason: string | null }> }}
 */
export function checkChunkBudgets({ target, files }) {
  const violations = [];

  for (const file of files) {
    const path = normalizeChunkPath(file.path);
    const budget = budgetFor(target, path);
    const maxBytes = budget?.maxBytes ?? DEFAULT_CHUNK_BUDGET_BYTES;
    if (file.bytes > maxBytes) {
      violations.push({ path, bytes: file.bytes, maxBytes, reason: budget?.reason ?? null });
    }
  }

  return { ok: violations.length === 0, violations };
}

const BROWSER_TO_TARGET = {
  chrome: 'chromium',
  chromium: 'chromium',
  brave: 'chromium',
  edge: 'edge',
  firefox: 'firefox',
};

function browserToTarget(browser) {
  const target = BROWSER_TO_TARGET[browser];
  if (!target) throw new Error(`unknown browser "${browser}" (expected one of ${Object.keys(BROWSER_TO_TARGET).join(', ')})`);
  return target;
}

/**
 * Resolve the dist target from `wxt build` arguments.
 *
 * @param {string[]} argv arguments after the wrapper's own name
 * @returns {'chromium' | 'edge' | 'firefox'}
 */
export function resolveTarget(argv) {
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '-b' || arg === '--browser') {
      const value = argv[index + 1];
      if (!value) throw new Error(`${arg} requires a browser name`);
      return browserToTarget(value);
    }
    if (arg.startsWith('--browser=')) {
      return browserToTarget(arg.slice('--browser='.length));
    }
  }
  return 'chromium';
}
