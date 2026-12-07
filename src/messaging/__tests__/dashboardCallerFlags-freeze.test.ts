/**
 * dashboardCallerFlags-freeze.test.ts
 * Freeze: no caller passes a retryAttempts flag (PBI 2026-12-06-05, Wave 3).
 *
 * Dashboard-hop retry is owned by rows (DashboardHopSpec.retry) and executed
 * once in DashboardGateway — callers never pass retry flags. A reintroduced
 * per-call flag would silently fork the policy the golden pin freezes, so
 * this tree scan fails on any code occurrence of `retryAttempts` outside
 * the row definitions and the single gateway execution point.
 *
 * Allowed (and only allowed):
 * - src/messaging/sqliteWireTable.ts — the DashboardRetryPolicy interface
 *   and the row-owned values (the single owner).
 * - src/messaging/dashboardGateway.ts — the single `hop.retry?.retryAttempts`
 *   read that executes the row policy.
 * Comments are stripped before matching (policy talk in comments is fine);
 * strings are stripped first so a `//` inside a URL cannot hide a flag.
 * Tests (`__tests__`, `*.test.ts`) are out of scope: they script the policy
 * to verify the loop.
 */

import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRootFromUrl } from '../../../testDir/repoRoot.js';

const ALLOWED_FILES = new Set([
  'src/messaging/sqliteWireTable.ts',
  'src/messaging/dashboardGateway.ts',
]);

const STRING_LITERAL = /'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g;

function codeWithoutStringsAndComments(line: string): string {
  return line.replace(STRING_LITERAL, "''").split('//')[0] ?? '';
}

function collectSources(root: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.ts')) continue;
    const full = join(entry.parentPath ?? '', entry.name);
    if (full.includes('__tests__') || full.endsWith('.test.ts')) continue;
    out.push(full);
  }
  return out.sort();
}

describe('dashboard caller retry flags (PBI 2026-12-06-05)', () => {
  it('has no retryAttempts flag outside the row definitions and the gateway', () => {
    // Source-scanning gate: always read the real repo tree, even when
    // this test itself runs from inside a Stryker sandbox copy.
    const root = repoRootFromUrl(import.meta.url);
    const files = collectSources(join(root, 'src'));
    expect(files.length).toBeGreaterThan(0);
    const violations: string[] = [];
    for (const file of files) {
      const rel = file.slice(root.length + 1);
      if (ALLOWED_FILES.has(rel)) continue;
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, index) => {
        if (/\bretryAttempts\b/.test(codeWithoutStringsAndComments(line))) {
          violations.push(`${rel}:${index + 1}: ${line.trim().slice(0, 120)}`);
        }
      });
    }
    expect(violations).toEqual([]);
  });
});
