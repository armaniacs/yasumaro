/**
 * buildWarningContract.test.ts
 *
 * Pins the build-output contract: which warnings this project expects (and
 * why), and the numeric chunk budgets that back the "chunks are larger than
 * 500 kB" warning. Both halves matter: a new warning must fail the build, and
 * an expected warning that stopped appearing must fail too, otherwise stale
 * entries normalize the next real occurrence.
 */
import { describe, it, expect } from 'vitest';
import {
  EXPECTED_BUILD_WARNINGS,
  CHUNK_BUDGETS,
  DEFAULT_CHUNK_BUDGET_BYTES,
  parseBuildWarnings,
  checkWarningContract,
  checkChunkBudgets,
  resolveTarget,
} from '../buildWarningContract.mjs';

/** Shape of a real chromium build, spinner escapes included. */
const CHROMIUM_OUTPUT = [
  'WXT 0.21.5',
  'i Building chromium-mv3 for production with Vite 8.3.8',
  '',
  ' WARN  The following entrypoints have been skipped:',
  '- opfs-worker',
  '',
  '\u001b[?25l',
  '\u001b[K[plugin builtin:vite-reporter] ',
  '(!) Some chunks are larger than 500 kB after minification. Consider:',
  '- Using dynamic import() to code-split the application',
  '- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.',
  '',
  '\u001b[K\u001b[?25h Built extension in 928 ms',
  '  - dist/chromium-mv3/background.js 576.15 kB',
].join('\n');

/** Firefox includes opfs-worker, so only the chunk warning appears. */
const FIREFOX_OUTPUT = CHROMIUM_OUTPUT.replace(' WARN  The following entrypoints have been skipped:\n- opfs-worker\n', '');

describe('parseBuildWarnings', () => {
  it('reads the skipped-entrypoint block and the chunk warning from a chromium build', () => {
    expect(parseBuildWarnings(CHROMIUM_OUTPUT)).toEqual([
      'entrypoint-skipped:opfs-worker',
      'chunk-size-over-limit',
    ]);
  });

  it('reports only the chunk warning when no entrypoint was skipped', () => {
    expect(parseBuildWarnings(FIREFOX_OUTPUT)).toEqual(['chunk-size-over-limit']);
  });

  it('reads every skipped entrypoint name, not just the first', () => {
    const output = ' WARN  The following entrypoints have been skipped:\n- opfs-worker\n- side-panel\n';
    expect(parseBuildWarnings(output)).toEqual([
      'entrypoint-skipped:opfs-worker',
      'entrypoint-skipped:side-panel',
    ]);
  });

  it('reports a WARN that is not the known skip block as unexpected', () => {
    expect(parseBuildWarnings(' WARN  Some plugin complained\n')).toEqual([
      'unexpected:Some plugin complained',
    ]);
  });

  it('reports an unknown (!) warning as unexpected instead of treating it as the chunk warning', () => {
    expect(parseBuildWarnings('(!) [plugin foo] unreachable code after return\n')).toEqual([
      'unexpected:[plugin foo] unreachable code after return',
    ]);
  });

  it('does not mistake ordinary output for a warning', () => {
    const output = [
      'i Building chromium-mv3 for production with Vite 8.3.8',
      'Build extension in 928 ms',
      '  - dist/chromium-mv3/background.js 576.15 kB',
      'WARNINGS.md was not touched',
    ].join('\n');
    expect(parseBuildWarnings(output)).toEqual([]);
  });

  it('dedupes a warning printed twice in the same build', () => {
    const twice = ' WARN  The following entrypoints have been skipped:\n- opfs-worker\n   WARN  The following entrypoints have been skipped:\n- opfs-worker\n';
    expect(parseBuildWarnings(twice)).toEqual(['entrypoint-skipped:opfs-worker']);
  });
});

describe('checkWarningContract', () => {
  it('accepts a chromium build that produces exactly the expected warnings', () => {
    const result = checkWarningContract({
      target: 'chromium',
      warnings: ['entrypoint-skipped:opfs-worker', 'chunk-size-over-limit'],
    });
    expect(result).toEqual({ ok: true, unexpected: [], missing: [] });
  });

  it('accepts a firefox build without the chromium-only skip warning', () => {
    const result = checkWarningContract({ target: 'firefox', warnings: ['chunk-size-over-limit'] });
    expect(result.ok).toBe(true);
  });

  it('fails on a warning that is not in the allowlist', () => {
    const result = checkWarningContract({
      target: 'chromium',
      warnings: ['entrypoint-skipped:opfs-worker', 'chunk-size-over-limit', 'unexpected:new plugin warning'],
    });
    expect(result.ok).toBe(false);
    expect(result.unexpected).toEqual(['unexpected:new plugin warning']);
    expect(result.missing).toEqual([]);
  });

  it('fails when an expected warning stopped appearing (stale allowlist entry)', () => {
    const result = checkWarningContract({ target: 'chromium', warnings: ['chunk-size-over-limit'] });
    expect(result.ok).toBe(false);
    expect(result.missing).toEqual(['entrypoint-skipped:opfs-worker']);
  });

  it('only requires the skip warning on the targets that actually skip the entry', () => {
    const result = checkWarningContract({ target: 'edge', warnings: ['chunk-size-over-limit'] });
    expect(result.missing).toEqual(['entrypoint-skipped:opfs-worker']);
  });
});

describe('checkChunkBudgets', () => {
  const chromiumFiles = [
    { path: 'background.js', bytes: 576_153 },
    { path: 'chunks/options-BkJRCBeo.js', bytes: 522_297 },
    { path: 'chunks/offscreen-CUDk2sPl.js', bytes: 234_700 },
  ];

  it('accepts the measured chromium build', () => {
    expect(checkChunkBudgets({ target: 'chromium', files: chromiumFiles })).toEqual({
      ok: true,
      violations: [],
    });
  });

  it('fails when background grows past its budget', () => {
    const result = checkChunkBudgets({
      target: 'chromium',
      files: [{ path: 'background.js', bytes: 700_000 }],
    });
    expect(result.ok).toBe(false);
    expect(result.violations[0]).toMatchObject({ path: 'background.js', bytes: 700_000 });
  });

  it('matches the hashed options chunk by pattern on every target', () => {
    for (const target of ['chromium', 'edge', 'firefox']) {
      const result = checkChunkBudgets({
        target,
        files: [{ path: 'chunks/options-abc123.js', bytes: 600_000 }],
      });
      expect(result.ok, target).toBe(false);
      expect(result.violations[0]?.path).toBe('chunks/options-abc123.js');
    }
  });

  it('applies the default budget to a chunk with no explicit entry', () => {
    const result = checkChunkBudgets({
      target: 'chromium',
      files: [{ path: 'chunks/new-feature.js', bytes: DEFAULT_CHUNK_BUDGET_BYTES + 1 }],
    });
    expect(result.ok).toBe(false);
    expect(result.violations[0]?.maxBytes).toBe(DEFAULT_CHUNK_BUDGET_BYTES);
  });

  it('keeps the firefox-only storage worker inside its own budget', () => {
    expect(
      checkChunkBudgets({ target: 'firefox', files: [{ path: 'opfs-worker.js', bytes: 575_947 }] }).ok,
    ).toBe(true);
  });

  it('normalizes windows separators before matching a budget', () => {
    const result = checkChunkBudgets({
      target: 'chromium',
      files: [{ path: 'chunks\\options-abc123.js', bytes: 600_000 }],
    });
    expect(result.ok).toBe(false);
    expect(result.violations[0]?.path).toBe('chunks/options-abc123.js');
  });
});

describe('resolveTarget', () => {
  it('defaults to chromium when no browser flag is passed', () => {
    expect(resolveTarget([])).toBe('chromium');
  });

  it('reads the short -b flag', () => {
    expect(resolveTarget(['-b', 'firefox'])).toBe('firefox');
  });

  it('reads the --browser flag with a separate value', () => {
    expect(resolveTarget(['--browser', 'edge'])).toBe('edge');
  });

  it('reads the --browser=value form', () => {
    expect(resolveTarget(['--browser=firefox'])).toBe('firefox');
  });

  it('maps chrome to the chromium target name used by dist', () => {
    expect(resolveTarget(['-b', 'chrome'])).toBe('chromium');
  });
});

describe('contract data', () => {
  it('gives every expected warning a target list and a reason', () => {
    for (const entry of EXPECTED_BUILD_WARNINGS) {
      expect(entry.targets.length).toBeGreaterThan(0);
      expect(entry.reason.length).toBeGreaterThan(30);
    }
  });

  it('has no duplicate expected-warning ids', () => {
    const ids = EXPECTED_BUILD_WARNINGS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('expects the chunk warning on every target, matching the per-file budgets below', () => {
    for (const target of ['chromium', 'edge', 'firefox']) {
      expect(EXPECTED_BUILD_WARNINGS.some((e) => e.id === 'chunk-size-over-limit' && e.targets.includes(target))).toBe(true);
    }
  });

  it('gives every chunk budget a reason and a ceiling above the default', () => {
    for (const budget of CHUNK_BUDGETS) {
      expect(budget.reason.length).toBeGreaterThan(20);
      expect(budget.maxBytes).toBeGreaterThan(DEFAULT_CHUNK_BUDGET_BYTES);
    }
  });
});
