/**
 * encryptionSession-cluster-deps.test.ts (PBI 2026-11-28-04)
 *
 * Pins the one-way dependency graph of the encryption session cluster split
 * (BDD scenario: "依存は一方向 (cycle なし)"):
 * - the three sibling modules (masterPasswordLifecycle / anonymousSecretEnvelope
 *   / apiKeyReencryption) import the core one-way;
 * - the core never imports them — the anonymous key branch resolves through the
 *   registerAnonymousKeyResolver seam instead of an import cycle.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const STORAGE_DIR = resolve(process.cwd(), 'src/utils/storage');
const CORE_FILE = 'encryptionSessionCore.ts';
const SIBLING_FILES = [
    'masterPasswordLifecycle.ts',
    'anonymousSecretEnvelope.ts',
    'apiKeyReencryption.ts',
] as const;

const coreSource = readFileSync(join(STORAGE_DIR, CORE_FILE), 'utf-8');

describe('encryption session cluster dependency direction (PBI 2026-11-28-04)', () => {
    it('core imports none of the three sibling modules (acyclic graph)', () => {
        for (const sibling of SIBLING_FILES) {
            const specifier = `./${sibling.replace(/\.ts$/, '.js')}`;
            expect(coreSource, `${CORE_FILE} must not import ${specifier}`).not.toContain(specifier);
        }
    });

    for (const sibling of ['masterPasswordLifecycle.ts', 'anonymousSecretEnvelope.ts'] as const) {
        it(`${sibling} imports the core one-way`, () => {
            const src = readFileSync(join(STORAGE_DIR, sibling), 'utf-8');
            expect(src, `${sibling} must import ./encryptionSessionCore.js`).toContain(
                './encryptionSessionCore.js'
            );
        });
    }

    it('apiKeyReencryption is cluster-free (keys arrive via the resolveKeys resolver)', () => {
        const src = readFileSync(join(STORAGE_DIR, 'apiKeyReencryption.ts'), 'utf-8');
        expect(src, 'apiKeyReencryption must not import the core').not.toContain(
            './encryptionSessionCore.js'
        );
        expect(src, 'apiKeyReencryption must not import the lifecycle').not.toContain(
            './masterPasswordLifecycle.js'
        );
        expect(src, 'apiKeyReencryption must not import the envelope').not.toContain(
            './anonymousSecretEnvelope.js'
        );
    });

    it('facade re-exports named symbols only (no export * leaking cluster internals)', () => {
        const facade = readFileSync(join(STORAGE_DIR, 'encryptionSession.ts'), 'utf-8');
        expect(facade).not.toMatch(/export\s+\*/);
    });
});
