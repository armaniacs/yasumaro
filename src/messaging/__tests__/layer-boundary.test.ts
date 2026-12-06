/**
 * layer-boundary.test.ts
 * Mechanical check that the neutral wire layer has no static edge
 * to background — runtime or type (PBI 2026-12-06-02).
 *
 * The ExtensionMessage union home moved to src/messaging/messageEnvelope.ts,
 * so the former messageTypes.js shim exception (PBI 2026-12-05-09) is gone:
 * messaging must not import background at all. Dynamic import is out of scope
 * (no dynamic background import exists in messaging; the runtime gate above
 * would catch a static one).
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRootFromUrl } from '../../../testDir/repoRoot.js';

const STATIC_RUNTIME_EDGE = /^(?:import|export)\s+(?:\{|\*)[^;]*?from\s+'\.\.\/background[^']*'/m;

// `import type` used to slip past STATIC_RUNTIME_EDGE by design, which once let
// dashboardGateway import the offscreenGateway implementation module for
// SqliteResult (fixed by PBI 2026-12-05-09) and the whole messaging layer
// type-import background/messageTypes.ts for the wire contract (fixed by
// PBI 2026-12-06-02: the union home is now messageEnvelope.ts). No background
// path — runtime or type — may remain.
const TYPE_BACKGROUND_EDGE = /(?:import|export)\s+type\s[^;]*?from\s+'(\.\.\/background[^']*)'/;

function collectMessagingSources(root: string): string[] {
    const out: string[] = [];
    for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.ts')) continue;
        const full = join(entry.parentPath, entry.name);
        if (full.includes('__tests__')) continue;
        out.push(full);
    }
    return out.sort();
}

describe('messaging layer boundary', () => {
    it('has no static runtime import from background', () => {
        // Source-scanning gate: always read the real repo tree, even when
        // this test itself runs from inside a Stryker sandbox copy.
        const root = join(repoRootFromUrl(import.meta.url), 'src/messaging');
        const files = collectMessagingSources(root);
        expect(files.length).toBeGreaterThan(0);
        const violations = files.filter((file) => STATIC_RUNTIME_EDGE.test(readFileSync(file, 'utf8')));
        expect(violations).toEqual([]);
    });

    it('allows no type imports from background either (union home is messageEnvelope.ts)', () => {
        const root = join(repoRootFromUrl(import.meta.url), 'src/messaging');
        const files = collectMessagingSources(root);
        expect(files.length).toBeGreaterThan(0);
        // Fresh global regex per file: `g`-flagged lastIndex must not leak
        // between readFileSync calls.
        const globalEdge = new RegExp(TYPE_BACKGROUND_EDGE.source, 'g');
        const violations = files.flatMap((file) =>
            (readFileSync(file, 'utf8').match(globalEdge) ?? []).map(
                (statement) => `${file}: ${statement}`,
            ),
        );
        expect(violations).toEqual([]);
    });

    it('regex rejects runtime imports but allows import type', () => {
        expect(STATIC_RUNTIME_EDGE.test("import { A } from '../background/x.js';")).toBe(true);
        expect(STATIC_RUNTIME_EDGE.test("import type { A } from '../background/x.js';")).toBe(false);
        expect(STATIC_RUNTIME_EDGE.test("export { A } from '../background/x.js';")).toBe(true);
    });

    it('type-edge regex matches import/export type but not runtime imports', () => {
        expect(TYPE_BACKGROUND_EDGE.test("import type { A } from '../background/x.js';")).toBe(true);
        expect(TYPE_BACKGROUND_EDGE.test("import type {\n  A,\n} from '../background/messageTypes.js';")).toBe(true);
        expect(TYPE_BACKGROUND_EDGE.test("export type { A } from '../background/x.js';")).toBe(true);
        expect(TYPE_BACKGROUND_EDGE.test("import { A } from '../background/x.js';")).toBe(false);
        expect(TYPE_BACKGROUND_EDGE.test("import type { A } from './messageTypes.js';")).toBe(false);
        expect(TYPE_BACKGROUND_EDGE.test("await import('../background/x.js');")).toBe(false);
    });
});
