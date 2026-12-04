/**
 * panelMicroInfra.test.ts
 * Mechanical source-scan pin for the asyncData panel micro-infra
 * (PBI 2026-12-05-11): the duplicated one-liners exist exactly once.
 * Same style as the messaging layer-boundary test — always read the real
 * repo tree, even when this test runs from inside a Stryker sandbox copy.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRootFromUrl } from '../../../../../testDir/repoRoot.js';

const QUERY_BY_ID_DEF = /^(?:export )?function queryById\b/m;
// The transient-alert shape the four load/preview error pairs duplicated:
// a created div getting role="alert" plus an errorMessage() text. Persistent
// markup (role="alert" inside HTML templates) and the in-row regenerate
// error (plain message text, no errorMessage) are different mechanisms and
// are intentionally not covered by this marker pair.
const TRANSIENT_ALERT_SHAPE = (src: string): boolean =>
  src.includes("setAttribute('role', 'alert')") && src.includes('errorMessage(');

function collectAsyncDataSources(root: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.ts')) continue;
    const full = join(entry.parentPath, entry.name);
    if (full.includes('__tests__')) continue;
    out.push(full);
  }
  return out.sort();
}

describe('asyncData panel micro-infra single definitions (PBI 2026-12-05-11)', () => {
  const root = join(repoRootFromUrl(import.meta.url), 'src/dashboard/panels/asyncData');
  const files = collectAsyncDataSources(root);

  it('collects the asyncData sources without descending into tests', () => {
    expect(files.length).toBeGreaterThan(0);
    expect(files.some((f) => f.includes('__tests__'))).toBe(false);
  });

  it('defines queryById exactly once, in the shared helper module', () => {
    const defs = files.filter((file) => QUERY_BY_ID_DEF.test(readFileSync(file, 'utf8')));
    expect(defs).toEqual([join(root, 'panelDomHelpers.ts')]);
  });

  it('creates the transient role="alert" error divs only in the shared helper', () => {
    const offenders = files.filter((file) => TRANSIENT_ALERT_SHAPE(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([join(root, 'panelDomHelpers.ts')]);
  });
});
