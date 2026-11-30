/**
 * cliSchemaFixture.ts
 * Builds the SQL fixtures the Rust CLI's e2e tests create their databases
 * from (cli/tests/fixtures). Each fixture is the sqlite_master dump of a real
 * SQLite database created the same way the extension creates the file a user
 * exports, so the CLI is tested against the exported shape, not a hand copy.
 *
 * Used by scripts/gen-cli-schema-fixture.mjs (writes the files) and by
 * scripts/__tests__/cliSchemaFixture.test.ts (drift check).
 */
import Database from 'better-sqlite3';
import { BOOT_PRAGMAS, bootSqliteEngine } from '../src/offscreen/sqliteBoot.js';
import { ARCHIVE_SCHEMA_STATEMENTS } from '../src/offscreen/schema.js';
import type { SqliteEngine, SqliteRow, SqliteValue } from '../src/offscreen/sqliteEngine.js';

export const REGENERATE_COMMAND = 'npm run gen:cli-schema-fixture';

/** Repo-relative directory of the CLI's SQL fixtures. */
export const CLI_FIXTURE_DIR = 'cli/tests/fixtures';

/** Hand-maintained list of browsing_logs columns the CLI reads. */
export const CLI_COLUMNS_FIXTURE = 'cli-columns.txt';

export interface CliSchemaFixture {
  fileName: string;
  content: string;
}

interface MasterRow {
  type: string;
  name: string;
  sql: string | null;
}

function wrapBetterSqlite(db: Database.Database): SqliteEngine {
  return {
    async exec(sql, params = []) {
      if (params.length > 0) db.prepare(sql).run(...params);
      else db.exec(sql);
    },
    async query(sql, params = []) {
      return db.prepare(sql).all(...params) as SqliteRow[];
    },
    async queryValue(sql, params = []) {
      const row = db.prepare(sql).get(...params) as SqliteRow | undefined;
      if (!row) return null;
      return (Object.values(row)[0] ?? null) as SqliteValue;
    },
    async close() {
      db.close();
    },
  };
}

/**
 * Replayable DDL in creation order. Excluded: sqlite_* internals and
 * autoindexes (sql IS NULL), which SQLite creates on its own, and FTS5 shadow
 * tables, which CREATE VIRTUAL TABLE creates — replaying them first would make
 * the virtual table creation fail.
 */
function dumpSchema(db: Database.Database): string[] {
  const rows = db
    .prepare("SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY rowid")
    .all() as MasterRow[];
  const virtualTables = rows
    .filter((row) => row.type === 'table' && /^CREATE VIRTUAL TABLE/i.test(row.sql ?? ''))
    .map((row) => row.name);
  return rows
    .filter((row): row is MasterRow & { sql: string } => row.sql !== null)
    .filter((row) => !virtualTables.some((vtab) => row.type === 'table' && row.name.startsWith(`${vtab}_`)))
    .map((row) => `${row.sql.replace(/\r\n?/g, '\n')};`);
}

function render(description: string, source: string, statements: readonly string[]): string {
  const header = [
    `-- ${description}`,
    `-- Generated from ${source}.`,
    `-- Do not edit by hand; regenerate with: ${REGENERATE_COMMAND}`,
  ];
  return `${header.join('\n')}\n\n${statements.join('\n\n')}\n`;
}

/**
 * The Dashboard ".db" export is the live database file copied verbatim, so its
 * schema is whatever the boot sequence (pragmas, schema, migrations, FTS5)
 * leaves behind. journal_mode=WAL is persisted in the file header, so the
 * fixture replays it; the other boot pragmas are per-connection.
 */
async function buildMainExportSchema(): Promise<string> {
  const db = new Database(':memory:');
  try {
    const { fts5Available } = await bootSqliteEngine(wrapBetterSqlite(db));
    if (!fts5Available) {
      throw new Error('FTS5 is unavailable in better-sqlite3; the main export fixture would silently lose its FTS table');
    }
    return render(
      'Dashboard .db export: the live extension database (FTS5 + sync triggers).',
      'the boot sequence in src/offscreen/sqliteBoot.ts (schema.ts + migrations.ts)',
      [...BOOT_PRAGMAS.filter((pragma) => /journal_mode/i.test(pragma)), ...dumpSchema(db)],
    );
  } finally {
    db.close();
  }
}

function buildArchiveExportSchema(): string {
  const db = new Database(':memory:');
  try {
    for (const statement of ARCHIVE_SCHEMA_STATEMENTS) {
      db.exec(statement);
    }
    return render(
      'Archive panel .db export: browsing_logs + archive meta, no FTS5.',
      'ARCHIVE_SCHEMA_STATEMENTS in src/offscreen/schema.ts',
      dumpSchema(db),
    );
  } finally {
    db.close();
  }
}

export async function buildCliSchemaFixtures(): Promise<CliSchemaFixture[]> {
  return [
    { fileName: 'schema.sql', content: await buildMainExportSchema() },
    { fileName: 'archive-schema.sql', content: buildArchiveExportSchema() },
  ];
}
