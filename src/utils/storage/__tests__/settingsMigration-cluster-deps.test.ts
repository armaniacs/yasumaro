/**
 * settingsMigration-cluster-deps.test.ts (PBI 2026-12-03-10)
 *
 * Structure pin for the settings migration cluster split (facade + state core
 * + 3 responsibility modules), mirroring the encryptionSession split
 * (PBI 2026-11-28-04):
 * - the runner, decrypt core and loopback seeding import the state core one-way
 *   (or not at all) — the state core never imports them (acyclic graph);
 * - the facade re-exports named symbols only (no export * leaking internals);
 * - the storage-key contract pins the split must not touch are still exported
 *   from the facade path consumers use (SETTINGS_MIGRATED_KEY) and the
 *   ApplyMigrationsOptions boolean-compat contract still exists on the core.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const STORAGE_DIR = resolve(process.cwd(), 'src/utils/storage');
const CORE_FILE = 'settingsMigrationState.ts';
const SIBLING_FILES = [
    'settingsMigrationRunner.ts',
    'apiKeyMigration.ts',
    'providerLoopbackMigration.ts',
] as const;

const coreSource = readFileSync(join(STORAGE_DIR, CORE_FILE), 'utf-8');

describe('settings migration cluster dependency direction (PBI 2026-12-03-10)', () => {
    it('state core imports none of the three sibling modules (acyclic graph)', () => {
        for (const sibling of SIBLING_FILES) {
            const specifier = `./${sibling.replace(/\.ts$/, '.js')}`;
            expect(coreSource, `${CORE_FILE} must not import ${specifier}`).not.toContain(specifier);
        }
    });

    it('runner imports the state core one-way', () => {
        const src = readFileSync(join(STORAGE_DIR, 'settingsMigrationRunner.ts'), 'utf-8');
        expect(src).toContain('./settingsMigrationState.js');
    });

    it('apiKeyMigration is runner-free and loopback-free', () => {
        const src = readFileSync(join(STORAGE_DIR, 'apiKeyMigration.ts'), 'utf-8');
        expect(src, 'decrypt core must not import the runner').not.toContain('./settingsMigrationRunner.js');
        expect(src, 'decrypt core must not import the loopback module').not.toContain('./providerLoopbackMigration.js');
    });

    it('providerLoopbackMigration does not import the decrypt core', () => {
        const src = readFileSync(join(STORAGE_DIR, 'providerLoopbackMigration.ts'), 'utf-8');
        expect(src).not.toContain('./apiKeyMigration.js');
    });

    it('facade re-exports named symbols only (no export * leaking cluster internals)', () => {
        const facade = readFileSync(join(STORAGE_DIR, 'settingsMigration.ts'), 'utf-8');
        expect(facade).not.toMatch(/export\s+\*/);
    });

    it('facade still exports the migration key the monolith exported', () => {
        // The raw-key gate constant must survive the split unchanged
        // (PBI 落とし穴: SETTINGS_MIGRATED_KEY の値は不変).
        const facade = readFileSync(join(STORAGE_DIR, 'settingsMigration.ts'), 'utf-8');
        expect(facade).toContain('SETTINGS_MIGRATED_KEY');
        expect(coreSource).toContain("export const SETTINGS_MIGRATED_KEY = 'settings_migrated';");
    });

    it('decrypt core keeps the ApplyMigrationsOptions boolean-compat contract', () => {
        // The legacy boolean contract for the options parameter (old
        // rawEncrypted flag) must survive the split unchanged (PBI 落とし穴:
        // ApplyMigrationsOptionsContract pin には触れない).
        const core = readFileSync(join(STORAGE_DIR, 'apiKeyMigration.ts'), 'utf-8');
        expect(core).toContain('type ApplyMigrationsOptionsContract = ApplyMigrationsOptions | boolean;');
    });
});
