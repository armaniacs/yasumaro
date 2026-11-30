#!/usr/bin/env node
/**
 * gen-cli-schema-fixture.mjs
 * Regenerates the Rust CLI's SQL schema fixtures (cli/tests/fixtures/*.sql)
 * from the extension schema (src/offscreen/schema.ts + migrations.ts).
 *
 * Usage: npm run gen:cli-schema-fixture
 *
 * The generation logic lives in scripts/cliSchemaFixture.ts so the vitest
 * drift test and this script share it; the TS module is bundled with esbuild
 * because its src/ imports use `.js` specifiers that plain node cannot map
 * back to `.ts` files.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// The bundle keeps packages external, and ESM resolves bare specifiers from
// the importing file's location (NODE_PATH is ignored), so the bundle must sit
// under the repo's node_modules rather than in the OS temp dir.
const cacheDir = join(repoRoot, 'node_modules', '.cache');
mkdirSync(cacheDir, { recursive: true });
const bundleDir = mkdtempSync(join(cacheDir, 'gen-cli-schema-fixture-'));
const bundlePath = join(bundleDir, 'cliSchemaFixture.mjs');

try {
  await esbuild.build({
    entryPoints: [join(repoRoot, 'scripts/cliSchemaFixture.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    outfile: bundlePath,
    logLevel: 'warning',
  });
  const { buildCliSchemaFixtures, CLI_FIXTURE_DIR } = await import(pathToFileURL(bundlePath).href);
  const outDir = join(repoRoot, CLI_FIXTURE_DIR);
  mkdirSync(outDir, { recursive: true });
  for (const fixture of await buildCliSchemaFixtures()) {
    writeFileSync(join(outDir, fixture.fileName), fixture.content, 'utf8');
    console.log(`[gen-cli-schema-fixture] wrote ${CLI_FIXTURE_DIR}/${fixture.fileName}`);
  }
} finally {
  rmSync(bundleDir, { recursive: true, force: true });
}
