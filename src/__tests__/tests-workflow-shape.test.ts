/**
 * tests-workflow-shape.test.ts
 *
 * Pins the E2E workflow's execution shape in `.github/workflows/tests.yml`.
 *
 * Two properties are worth pinning because both failed silently before:
 *
 *   1. No duplicated work. The step used to select tests with `--grep
 *      @extension` only, and the usability specs also carry that tag, so the
 *      usability project ran a second time inside the extension job (~105s of
 *      duplicated tests per PR, invisible in a green run). Projects are named
 *      explicitly now; a reverted grep would resurrect the duplication.
 *   2. One wall clock, not the sum. Every E2E project is `workers: 1`, so the
 *      job's wall time was the sum of all 253 tests. Sharding is what makes the
 *      matrix meaningful, and the PR comment has to be posted by a job that
 *      sees every shard's result.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const raw = readFileSync(join(repoRoot, '.github/workflows/tests.yml'), 'utf8');
const lines = raw.split('\n');

interface Job {
  id: string;
  needs?: string;
  condition?: string;
  body: string[];
}

function parseJobs(): Map<string, Job> {
  const jobs = new Map<string, Job>();
  const jobsAt = lines.findIndex((line) => line === 'jobs:');
  expect(jobsAt).toBeGreaterThan(-1);

  for (let i = jobsAt + 1; i < lines.length; i += 1) {
    const header = /^ {2}([a-z][\w-]*):$/.exec(lines[i] ?? '');
    if (!header) continue;
    const id = header[1]!;
    let end = lines.length;
    for (let j = i + 1; j < lines.length; j += 1) {
      if (/^ {2}[a-z][\w-]*:$/.test(lines[j] ?? '')) {
        end = j;
        break;
      }
    }
    const body = lines.slice(i + 1, end);
    const needs = /^ {4}needs:\s*(.+)$/m.exec(body.join('\n'));
    const condition = /^ {4}if:\s*(.+)$/m.exec(body.join('\n'));
    jobs.set(id, {
      id,
      ...(needs ? { needs: needs[1]!.trim() } : {}),
      ...(condition ? { condition: condition[1]!.trim() } : {}),
      body,
    });
    i = end - 1;
  }
  return jobs;
}

const jobs = parseJobs();
const text = (id: string): string => jobs.get(id)?.body.join('\n') ?? '';
const packageJson = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')) as {
  scripts: Record<string, string>;
};

describe('extension E2E job', () => {
  it('shards the suite across runners', () => {
    const body = text('test');
    expect(body).toContain('matrix:');
    expect(body).toMatch(/shard:\s*\[/);
    expect(body).toContain('--shard=${{ matrix.shard }}/3');
    expect(body).toContain('fail-fast: false');
  });

  it('names every project instead of relying on the @extension grep', () => {
    const body = text('test');
    for (const project of ['extension', 'extension-heavy', 'interaction']) {
      expect(body, `${project} project is no longer selected explicitly`).toContain(`--project=${project}`);
    }
    // `--grep @extension` also selects the usability project, which has its own
    // job; that is the duplication this file exists to prevent. Comments may
    // still name the old flag, so only command lines are checked.
    const commandLines = text('test')
      .split('\n')
      .filter((line) => !/^\s*#/.test(line))
      .join('\n');
    expect(commandLines, 'a bare @extension grep duplicates the usability project').not.toContain(
      '--grep @extension',
    );
  });

  it('runs every E2E spec CI selects: no skip tag remains', () => {
    // Ask history runs against the fake LanguageModel (PBI 2026-12-18-08)
    // and the research-report download specs run headed because the launch
    // forwards the interaction project's headless option (PBI 2026-12-18-09).
    // A re-added skip tag would silently drop either without any CI signal.
    const commandLines = text('test')
      .split('\n')
      .filter((line) => !/^\s*#/.test(line))
      .join('\n');
    expect(commandLines).not.toContain('--grep-invert');
    const askSpec = readFileSync(join(repoRoot, 'testDir/e2e', 'ask-history.spec.ts'), 'utf8');
    expect(askSpec).not.toContain('@requires-ai');
    expect(askSpec).not.toContain('@headed-only');
    const reportSpec = readFileSync(join(repoRoot, 'testDir/e2e', 'history-panel-ui.spec.ts'), 'utf8');
    expect(reportSpec).not.toContain('@requires-ai');
    expect(reportSpec).not.toContain('@headed-only');
  });

  it('forwards the project headless option to the manual extension launch', () => {
    // The interaction project sets headless: false, but the fixture calls
    // launchPersistentContext directly, so the option only works if every
    // launching fixture passes its built-in `headless` fixture through — both
    // on the fresh opt-out path and through the shared context manager.
    const shared = readFileSync(join(repoRoot, 'testDir/e2e/fixtures/extension-shared.fixture.ts'), 'utf8');
    expect(shared).toMatch(/headless:\s*options\.headless/);
    expect(shared).toMatch(/launchExtensionContext\(launchOptions\)/);
    for (const fixture of ['extension.fixture.ts', 'dashboard-shared.fixture.ts', 'popup-shared.fixture.ts']) {
      const src = readFileSync(join(repoRoot, 'testDir/e2e/fixtures', fixture), 'utf8');
      expect(src, `${fixture} does not forward headless`).toMatch(/(?:launchFreshContext|acquire)\([\s\S]*?\bheadless\b/);
    }
    const config = readFileSync(join(repoRoot, 'testDir/playwright.config.ts'), 'utf8');
    const interactionProject = config.slice(
      config.indexOf("name: 'interaction',"),
      config.indexOf("name: 'a11y',"),
    );
    expect(interactionProject).toMatch(/headless:\s*false/);
  });

  it('keeps every shard report rather than overwriting one artifact', () => {
    expect(text('test')).toContain('playwright-report-shard-${{ matrix.shard }}');
  });

  it('shares extension contexts per file by default and logs metrics (PBI 2026-12-18-07)', () => {
    const shared = readFileSync(join(repoRoot, 'testDir/e2e/fixtures/extension-shared.fixture.ts'), 'utf8');
    expect(shared).toMatch(/sharedContext:\s*\[true,\s*\{\s*option:\s*true\s*\}\]/);
    expect(shared).toMatch(/scope:\s*'worker'/);
    expect(shared).toContain('testInfo.file');
    expect(shared).toContain('[e2e-context]');
    expect(shared).toContain('[e2e-context-summary]');
    expect(shared).toContain("subtype: 'clear_all'");
  });

  it('cannot run the @interaction specs twice', () => {
    // The interaction specs also carry @extension, so the extension project
    // ran a headless copy of the same 20 tests before grepInvert (~25s). The
    // interaction project is their home: they need headed Chromium.
    const config = readFileSync(join(repoRoot, 'testDir/playwright.config.ts'), 'utf8');
    const extensionProject = config.slice(
      config.indexOf("name: 'extension',"),
      config.indexOf("name: 'extension-heavy',"),
    );
    expect(extensionProject, 'the extension project must exclude @interaction').toMatch(
      /grepInvert:\s*\/@interaction\//,
    );
  });

  it('cannot run the usability suite twice', () => {
    // Every file under e2e/usability also carries @extension, so the extension
    // project ran the same 48 tests as the usability job (94.3s across the
    // three shards of the test job). The usability project owns the directory.
    const config = readFileSync(join(repoRoot, 'testDir/playwright.config.ts'), 'utf8');
    const extensionProject = config.slice(
      config.indexOf("name: 'extension',"),
      config.indexOf("name: 'extension-heavy',"),
    );
    expect(extensionProject).toContain("'**/usability/**'");
  });

  it('keeps the local CI mirror selecting the same projects', () => {
    // `npm run test:e2e:ci` is how a developer reproduces the CI E2E job. Left
    // on `--grep @extension` it would keep running the usability project twice
    // locally after CI stopped doing so.
    const script = packageJson.scripts['test:e2e:ci'] ?? '';
    for (const project of ['extension', 'extension-heavy', 'interaction']) {
      expect(script, `${project} is missing from test:e2e:ci`).toContain(`--project=${project}`);
    }
    expect(script).not.toContain('--grep @extension');
    // Same exclusion as CI, or the local mirror fails on a machine without a
    // live AI backend.
    expect(script).not.toContain('--grep-invert');
  });
});

describe('usability job', () => {
  it('still owns the usability project it was removed from the E2E grep', () => {
    expect(packageJson.scripts['test:e2e:usability:ci']).toContain('--project=usability');
    expect(text('usability')).toContain('npm run test:e2e:usability:ci');
  });

  it('runs the axe-core specs too, so dropping the standalone a11y job keeps them', () => {
    expect(jobs.has('a11y'), 'the a11y job was folded into usability; a second job re-adds 45s of setup').toBe(
      false,
    );
    const body = text('usability');
    // The project, not the tag: a tag grep would also select a spec carrying
    // @a11y under e2e/usability, which this job has already run. Only command
    // lines count; the comment beside the step names the old flag.
    const commandLines = body
      .split('\n')
      .filter((line) => !/^\s*#/.test(line))
      .join('\n');
    expect(commandLines).toContain('--project=a11y');
    expect(commandLines).not.toContain('--grep @a11y');
  });

  it('gives the folded a11y run its own HTML report directory', () => {
    // Both runs would otherwise write playwright-report/ and the second would
    // delete the first before the artifact upload.
    expect(text('usability')).toContain('PLAYWRIGHT_HTML_REPORT');
  });
});

describe('PR comment', () => {
  it('is posted once, by a job that sees every shard', () => {
    expect(text('test'), 'shards would race to write the same comment').not.toContain('Comment PR with results');
    const summary = jobs.get('e2e-summary');
    expect(summary?.needs).toBe('test');
    expect(summary?.condition).toContain('always()');
    expect(text('e2e-summary')).toContain('E2E_OUTCOME: ${{ needs.test.result }}');
  });
});

describe('action pinning', () => {
  it('pins every action to a commit SHA', () => {
    for (const match of raw.matchAll(/uses:\s*(\S+)/g)) {
      expect(match[1], `${match[1]} is not SHA-pinned`).toMatch(/@[0-9a-f]{40}$/);
    }
  });
});
