// @vitest-environment node
/**
 * Contract between the extension's SQLite schema and the Rust CLI.
 *
 * The CLI's e2e tests build their databases from static SQL fixtures under
 * cli/tests/fixtures (cargo test never runs node). These tests keep those
 * fixtures equal to what the extension's own boot sequence produces, so a
 * schema.ts / migrations.ts change that is not mirrored into the fixtures
 * fails here, in the vitest run that every schema change already triggers.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildCliSchemaFixtures,
  CLI_COLUMNS_FIXTURE,
  CLI_FIXTURE_DIR,
  REGENERATE_COMMAND,
} from '../cliSchemaFixture.js';
import { ARCHIVE_INSERT_COLUMN_NAMES } from '../../src/offscreen/schema.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function readFixture(fileName: string): string {
  return readFileSync(path.join(repoRoot, CLI_FIXTURE_DIR, fileName), 'utf8');
}

describe('CLI schema fixtures match the extension schema', () => {
  it('produces the Dashboard export and archive export fixtures', async () => {
    const fixtures = await buildCliSchemaFixtures();
    expect(fixtures.map((f) => f.fileName)).toEqual(['schema.sql', 'archive-schema.sql']);
  });

  it('committed fixtures equal the generated schema (drift check)', async () => {
    for (const fixture of await buildCliSchemaFixtures()) {
      expect(
        readFixture(fixture.fileName),
        `${CLI_FIXTURE_DIR}/${fixture.fileName} is stale against src/offscreen/schema.ts. ` +
          `Regenerate it with: ${REGENERATE_COMMAND}`,
      ).toBe(fixture.content);
    }
  });

  it('generation is deterministic and LF-only', async () => {
    const first = await buildCliSchemaFixtures();
    const second = await buildCliSchemaFixtures();
    expect(second).toEqual(first);
    for (const fixture of first) {
      expect(fixture.content).not.toContain('\r');
      expect(fixture.content.endsWith('\n')).toBe(true);
    }
  });

  it('the main export carries FTS5 and the archive export does not', async () => {
    const [main, archive] = await buildCliSchemaFixtures();
    expect(main?.content).toContain('CREATE VIRTUAL TABLE browsing_logs_fts');
    expect(main?.content).toContain('CREATE TRIGGER browsing_logs_ai');
    expect(archive?.content).not.toMatch(/VIRTUAL TABLE|browsing_logs_fts|CREATE TRIGGER/i);
    expect(archive?.content).toContain('CREATE TABLE yasumaro_archive_meta');
  });

  it('the main export has no FTS5 shadow tables (CREATE VIRTUAL TABLE creates them)', async () => {
    const [main] = await buildCliSchemaFixtures();
    expect(main?.content).not.toMatch(/browsing_logs_fts_(data|idx|docsize|config)/);
  });
});

describe('columns the CLI reads exist in the extension schema', () => {
  const cliColumns = readFixture(CLI_COLUMNS_FIXTURE)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  it('lists at least the columns every CLI query needs', () => {
    expect(cliColumns).toEqual(expect.arrayContaining(['id', 'created_at', 'is_deleted']));
  });

  it.each(cliColumns)('%s is a browsing_logs column (id + COLUMN_NAMES)', (column) => {
    expect(
      (ARCHIVE_INSERT_COLUMN_NAMES as readonly string[]).includes(column),
      `${column} (listed in ${CLI_FIXTURE_DIR}/${CLI_COLUMNS_FIXTURE}) is not a column of ` +
        'browsing_logs in src/offscreen/schema.ts; the CLI would read a column the extension no longer writes',
    ).toBe(true);
  });
});
