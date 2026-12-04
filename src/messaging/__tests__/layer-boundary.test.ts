/**
 * layer-boundary.test.ts
 * Mechanical check that the neutral wire layer has no static runtime edge
 * to background. `import type` is allowed by the runtime gate but pinned
 * separately: only the background/messageTypes.js re-export shim may be
 * referenced (PBI 2026-12-05-09). Dynamic import is out of scope.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRootFromUrl } from '../../../testDir/repoRoot.js';

const STATIC_RUNTIME_EDGE = /^(?:import|export)\s+(?:\{|\*)[^;]*?from\s+'\.\.\/background[^']*'/m;

// `import type` slips past STATIC_RUNTIME_EDGE by design, which once let
// dashboardGateway import the offscreenGateway implementation module for
// SqliteResult. The vocabulary's home moved to the neutral layer
// (src/messaging/sqliteResults.ts), so the only permitted type edge is the
// messageTypes.js re-export shim (LAYERS.md); any other background path must
// fail here.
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

    it('allows type imports from background only for the messageTypes.js shim', () => {
        const root = join(repoRootFromUrl(import.meta.url), 'src/messaging');
        const files = collectMessagingSources(root);
        expect(files.length).toBeGreaterThan(0);
        // Fresh global regex per file: `g`-flagged lastIndex must not leak
        // between readFileSync calls.
        const globalEdge = new RegExp(TYPE_BACKGROUND_EDGE.source, 'g');
        const violations = files.flatMap((file) =>
            (readFileSync(file, 'utf8').match(globalEdge) ?? [])
                .map((statement) => `${file}: ${statement}`)
                .filter((statement) => !statement.includes('../background/messageTypes.js')),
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
