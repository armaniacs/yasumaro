/**
 * buildWarningContractWiring.test.ts
 *
 * The contract only protects anything if every build entry point goes through
 * the wrapper. `package.json` is the one place that decides that, so pin it
 * here: adding a new build script that calls `wxt build` directly would
 * silently reintroduce unread warnings.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const packageJson = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf-8')) as {
  scripts: Record<string, string>;
};

const BUILD_SCRIPTS = ['build', 'build:store', 'build:edge', 'build:brave', 'build:firefox'];

describe('build warning contract wiring', () => {
  it('routes every production build script through scripts/wxt-build.mjs', () => {
    for (const name of BUILD_SCRIPTS) {
      const command = packageJson.scripts[name];
      expect(command, `${name} script is missing`).toBeDefined();
      expect(command, `${name} must enforce the build-output contract`).toContain('scripts/wxt-build.mjs');
    }
  });

  it('leaves no production build script bypassing the wrapper', () => {
    for (const name of BUILD_SCRIPTS) {
      expect(packageJson.scripts[name], `${name} bypasses the wrapper`).not.toMatch(/(^|[&|]\s*)wxt build(\s|$)/);
    }
  });

  it('keeps the watch build on the raw command (the wrapper waits for exit)', () => {
    expect(packageJson.scripts['build:watch']).toBe('wxt build --watch');
  });
});
