/**
 * agent-doc-references.test.ts
 *
 * Agent instruction files point readers at source files and guides. A renamed
 * or deleted target leaves the pointer behind, and an agent that follows it
 * either gives up or invents the content. This gate requires every relative
 * Markdown link and every backticked repo-relative path to exist.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { resolveRepoRoot } from '../../testDir/repoRoot.js';

const TRACKED_DOC = 'AGENTS.md';
const OPTIONAL_DOCS = ['.kilorules', 'CLAUDE.local.md', 'AGENTS.local.md'];
const SKILLS_DIR = '.agents/skills';

const PATH_PREFIXES = [
  'src/',
  'dev-docs/',
  'docs/',
  'scripts/',
  'testDir/',
  'entrypoints/',
  'public/',
  'eslint/',
  'bench/',
  'pbi/',
  '.agents/',
  '.claude/',
];

/**
 * Gitignored roots that exist only on a developer machine. A reference into one
 * is tolerated only while the whole root is absent (fresh clone, CI, worktree);
 * once the root exists, a missing file below it is a real broken reference.
 */
const LOCAL_ONLY_ROOTS = ['.agents', '.claude'];

/** Outputs of build, test and benchmark runs, absent until the tool has run. */
const GENERATED_ROOTS = [
  'bench/reports',
  'dev-docs/typedoc',
  'docs/typedoc',
  'testDir/coverage',
  'testDir/e2e/test-pages/probe/dist',
];

const PLACEHOLDER = /[<>{}*$|]|YYYY|\.\.\.|…/;

interface Reference {
  kind: 'link' | 'path';
  target: string;
}

function extractReferences(markdown: string): Reference[] {
  const refs: Reference[] = [];
  const prose = markdown.replace(/^[ \t]*(```|~~~)[\s\S]*?^[ \t]*\1[^\n]*$/gm, '');

  for (const [, span] of prose.matchAll(/`([^`\n]+)`/g)) {
    for (const token of span!.split(/\s+/)) {
      if (!PATH_PREFIXES.some((p) => token.startsWith(p))) continue;
      const target = token.replace(/#.*$/, '').replace(/(:\d+(-\d+)?)?[.,;:)]*$/, '');
      if (!PLACEHOLDER.test(target)) refs.push({ kind: 'path', target });
    }
  }

  // Inline code can contain link-shaped syntax that is an example, not a link.
  const withoutCode = prose.replace(/`[^`\n]*`/g, 'code');
  for (const [, raw] of withoutCode.matchAll(/\]\(\s*([^()\s]+)(?:\s+"[^"]*")?\s*\)/g)) {
    if (/^([a-z][a-z0-9+.-]*:|#|\/|~)/i.test(raw!)) continue;
    const target = raw!.replace(/#.*$/, '');
    if (!PLACEHOLDER.test(target)) refs.push({ kind: 'link', target });
  }

  return refs;
}

function isUnder(path: string, root: string): boolean {
  return path === root || path.startsWith(`${root}/`);
}

function isTolerated(repoRoot: string, path: string): boolean {
  if (GENERATED_ROOTS.some((root) => isUnder(path, root))) return true;
  return LOCAL_ONLY_ROOTS.some((root) => isUnder(path, root) && !existsSync(join(repoRoot, root)));
}

/** @returns the targets referenced by `doc` that are broken. */
function brokenReferences(repoRoot: string, doc: string, markdown: string): string[] {
  const broken: string[] = [];
  for (const { kind, target } of extractReferences(markdown)) {
    // Links resolve against the document, backticked paths against the root.
    const absolute = resolve(kind === 'link' ? join(repoRoot, dirname(doc)) : repoRoot, target);
    if (existsSync(absolute) || isTolerated(repoRoot, relative(repoRoot, absolute))) continue;
    broken.push(target);
  }
  return broken;
}

function markdownUnder(repoRoot: string, dir: string): string[] {
  if (!existsSync(join(repoRoot, dir))) return [];
  return readdirSync(join(repoRoot, dir), { recursive: true, encoding: 'utf-8' })
    .filter((f) => f.endsWith('.md'))
    .map((f) => `${dir}/${f}`);
}

function agentDocs(repoRoot: string): string[] {
  const optional = OPTIONAL_DOCS.filter((f) => existsSync(join(repoRoot, f)));
  return [TRACKED_DOC, ...optional, ...markdownUnder(repoRoot, SKILLS_DIR)];
}

describe('agent doc references', () => {
  const repoRoot = resolveRepoRoot(process.cwd());

  it.each(agentDocs(repoRoot))('%s references only existing files', (doc) => {
    const text = readFileSync(join(repoRoot, doc), 'utf-8');
    expect(brokenReferences(repoRoot, doc, text)).toEqual([]);
  });

  it(`extracts links and paths from ${TRACKED_DOC}, so the existence check is never vacuous`, () => {
    const refs = extractReferences(readFileSync(join(repoRoot, TRACKED_DOC), 'utf-8'));
    expect(refs.filter((r) => r.kind === 'link')).not.toHaveLength(0);
    expect(refs.filter((r) => r.kind === 'path')).not.toHaveLength(0);
  });
});

describe('reference extraction', () => {
  const repoRoot = resolveRepoRoot(process.cwd());

  it('extracts every reference from mixed prose, tables and lists', () => {
    const fixture = [
      '| Task | Read first |',
      '|------|-----------|',
      '| A | [a](dev-docs/a.md) + [b](dev-docs/b.md#section) |',
      '- See [c](./c.md "title"), [d](docs/d.md) and `src/e.ts:12-20`.',
      '- Run `node scripts/f.mjs --list`; read `testDir/g.ts`, then `entrypoints/h.ts`.',
      '```bash',
      'echo ignored',
      '```',
      'After the fence: [i](i.md) `eslint/j.mjs`',
    ].join('\n');

    const refs = extractReferences(fixture);

    expect(refs.filter((r) => r.kind === 'link').map((r) => r.target)).toEqual([
      'dev-docs/a.md',
      'dev-docs/b.md',
      './c.md',
      'docs/d.md',
      'i.md',
    ]);
    expect(refs.filter((r) => r.kind === 'path').map((r) => r.target)).toEqual([
      'src/e.ts',
      'scripts/f.mjs',
      'testDir/g.ts',
      'entrypoints/h.ts',
      'eslint/j.mjs',
    ]);
  });

  it('reports broken links and broken backticked paths', () => {
    const fixture = [
      'See [guide](dev-docs/NO_SUCH_GUIDE.md#section) and [`x`](./NO_SUCH.md "title").',
      'Edit `src/utils/noSuchModule.ts:12`, then run `node scripts/no-such-script.mjs --list`.',
    ].join('\n');

    expect(brokenReferences(repoRoot, TRACKED_DOC, fixture).sort()).toEqual([
      './NO_SUCH.md',
      'dev-docs/NO_SUCH_GUIDE.md',
      'scripts/no-such-script.mjs',
      'src/utils/noSuchModule.ts',
    ]);
  });

  it('resolves links against the document directory', () => {
    const fixture = '[rule](TEST_RULE.md)';
    expect(brokenReferences(repoRoot, 'dev-docs/x.md', fixture)).toEqual([]);
    expect(brokenReferences(repoRoot, TRACKED_DOC, fixture)).toEqual(['TEST_RULE.md']);
  });

  it('skips placeholders, URLs, anchors, fenced blocks and link syntax inside code', () => {
    const fixture = [
      '`src/<name>.ts` `dev-docs/ADR/YYYY-MM-DD.md` `src/**/*.ts` `src/{a,b}.ts`',
      '[site](https://example.com/a) [top](#top) `[x](nowhere.md)`',
      '```',
      '[x](nowhere.md) `src/nowhere.ts`',
      '```',
    ].join('\n');

    expect(extractReferences(fixture)).toEqual([]);
  });

  it('checks every path prefix', () => {
    const targets = [
      '.claude/no-such.md',
      'bench/no-such.md',
      'eslint/rules/no-such-rule.mjs',
      'pbi/no-such.md',
      'public/no-such.md',
    ];
    const fixture = targets.map((t) => `\`${t}\``).join(' ');

    expect(extractReferences(fixture).map((r) => r.target)).toEqual(targets);
  });
});

describe('missing target tolerance', () => {
  const docs = [TRACKED_DOC, 'CLAUDE.local.md', `${SKILLS_DIR}/some-skill/SKILL.md`];
  const localRefs = '`.agents/skills/no-such-skill/SKILL.md` `.claude/no-such.md`';
  let emptyRoot: string;
  let localRoot: string;

  beforeAll(() => {
    emptyRoot = mkdtempSync(join(tmpdir(), 'agent-doc-refs-'));
    localRoot = mkdtempSync(join(tmpdir(), 'agent-doc-refs-'));
    mkdirSync(join(localRoot, SKILLS_DIR), { recursive: true });
    mkdirSync(join(localRoot, '.claude'));
  });

  afterAll(() => {
    rmSync(emptyRoot, { recursive: true, force: true });
    rmSync(localRoot, { recursive: true, force: true });
  });

  it.each(docs)('%s: tolerates a local-only root that is absent as a whole', (doc) => {
    expect(brokenReferences(emptyRoot, doc, localRefs)).toEqual([]);
  });

  it.each(docs)('%s: reports a missing file once the local-only root exists', (doc) => {
    expect(brokenReferences(localRoot, doc, localRefs)).toEqual([
      '.agents/skills/no-such-skill/SKILL.md',
      '.claude/no-such.md',
    ]);
  });

  it.each(docs)('%s: tolerates generated outputs but not other ignored paths', (doc) => {
    const fixture = '`bench/reports/latest.json` `dev-docs/blog-no-such-draft.md`';

    expect(brokenReferences(emptyRoot, doc, fixture)).toEqual(['dev-docs/blog-no-such-draft.md']);
  });
});
