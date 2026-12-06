/**
 * dashboard-offscreen-import-pin.test.ts
 * PBI 2026-12-06-01 ― dashboard → offscreen 方向の機械ゲート。
 *
 * dashboard-background-import-pin (PBI 2026-12-05-04) が background 方向の
 * runtime 辺だけを gate するのに対し、offscreen 方向は無検査だった。
 * sqliteHistoryQuery.test.ts:17 が offscreen/queryPlan を runtime import
 * する実例があり、宣言 (LAYERS.md の層分離) と検査の乖離になっていた。
 *
 * 本ゲートは src/dashboard/ 配下の全 .ts (テスト含む) を実ツリー走査し、
 * offscreen 宛の runtime 辺 (静的・side-effect・動的) を検出する。テストを
 * 含めるのは、違反の実例がテスト内にあり、テスト内 import も実行時結合を
 * 作るためである (background pin の __tests__ 除外とは意図的に逆の選択。
 * 理由: background 方向は vi.mock のパス参照が大量にあるが、offscreen
 * 方向の正規の参照先は src/utils/ の中立モジュールであり、テストが
 * offscreen を直接参照する理由がない)。
 *
 * `import type` と inline 型のみの節は対象外 (runtime 辺を持たない)。
 * 許可リストは空が正規形: 新規辺は中立層への hoist で解消すること。
 * LAYERS.md 機械検査節に記録。
 *
 * 自己言及の扱い: 本ファイル自身は収集対象外 (SELF_FILE)。detector の
 * 単体テスト文字列が offscreen 宛リテラルを含むため、正規表現スキャンでは
 * 実辺と区別できない。除外は本ファイル 1 件に限定し、load-bearing 性を
 * 下の guard テストで固定する (除外を外すと gate 自身が赤になる)。
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync, type Stats } from 'node:fs';
import { join, relative, sep, posix } from 'node:path';
import { repoRootFromUrl } from '../../../testDir/repoRoot.js';

/** Runtime edge kind the gate distinguishes. `import type` is not an edge. */
type ImportKind = 'static' | 'dynamic';

interface OffscreenEdge {
  /** Repo-relative POSIX path of the importing file. */
  file: string;
  /** 1-based line number of the edge. */
  line: number;
  /** Import specifier exactly as written. */
  spec: string;
  kind: ImportKind;
  /** Trimmed, whitespace-collapsed matched source text. */
  statement: string;
}

/**
 * Sanctioned precedents: none. The allowlist exists only so a future
 * exception (if ever justified) is recorded with a reason in LAYERS.md
 * instead of silently passing. An empty list is the healthy state.
 */
interface AllowEntry {
  /** Suffix of the depth-normalized repo-relative target path. */
  spec: string;
  kind?: ImportKind;
  reason: string;
}

const ALLOWED_OFFSCREEN_EDGES: readonly AllowEntry[] = [];

const REPO_ROOT = repoRootFromUrl(import.meta.url);
const DASHBOARD_DIR = join(REPO_ROOT, 'src', 'dashboard');

/** This pin file itself: its detector unit-test strings contain offscreen
 *  literals (string context, not real edges) that the regex scanner cannot
 *  distinguish. The only collection exemption in this gate. */
const SELF_FILE = 'src/dashboard/__tests__/dashboard-offscreen-import-pin.test.ts';

const COMMENT_LINE_RE = /^\s*(?:\/\/|\/\*|\*|#|<!--)/;

const STATIC_FROM_SRC =
  '((?:^|\\n)\\s*(?:import|export)(?:\\s+(?!type\\b)|\\{)[^;]*?from\\s*)[\'"]([^\'"]+)[\'"]';

const SIDE_EFFECT_SRC = '((?:^|\\n)\\s*import\\s*)[\'"]([^\'"]+)[\'"]';

const DYNAMIC_SRC = '\\bimport\\s*\\(\\s*[\'"]([^\'"]+)[\'"]';

function stripCommentLines(source: string): string {
  return source
    .split('\n')
    .map((line) => (COMMENT_LINE_RE.test(line) ? '' : line))
    .join('\n');
}

function lineAt(text: string, index: number): number {
  return text.slice(0, index).split('\n').length;
}

function isTypeOnlyClause(statementHead: string): boolean {
  const clause = statementHead.match(/^\s*(?:import|export)\s*\{([^}]*)\}\s*from\s*$/);
  if (clause === null || clause[1] === undefined) return false;
  const specifiers = clause[1]
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '');
  return specifiers.length > 0 && specifiers.every((s) => s.startsWith('type '));
}

function scanOffscreenEdges(file: string, source: string): OffscreenEdge[] {
  const text = stripCommentLines(source);
  const edges: OffscreenEdge[] = [];
  const push = (kind: ImportKind, head: string, spec: string, index: number): void => {
    edges.push({
      file,
      line: lineAt(text, index),
      spec,
      kind,
      statement: `${head}'${spec}'`.trim().replace(/\s+/g, ' '),
    });
  };
  for (const m of text.matchAll(new RegExp(STATIC_FROM_SRC, 'g'))) {
    if (isTypeOnlyClause(m[1] ?? '')) continue;
    push('static', m[1] ?? '', m[2] ?? '', m.index ?? 0);
  }
  for (const m of text.matchAll(new RegExp(SIDE_EFFECT_SRC, 'g'))) {
    push('static', m[1] ?? '', m[2] ?? '', m.index ?? 0);
  }
  for (const m of text.matchAll(new RegExp(DYNAMIC_SRC, 'g'))) {
    push('dynamic', 'import(', m[1] ?? '', m.index ?? 0);
  }
  return edges;
}

function normalizeTarget(spec: string, file: string): string {
  if (!spec.startsWith('.')) return spec;
  return posix.normalize(posix.join(posix.dirname(file), spec));
}

function targetsOffscreen(normalized: string, raw: string): boolean {
  if (raw.startsWith('.')) {
    return normalized === 'src/offscreen' || normalized.startsWith('src/offscreen/');
  }
  return /(^|\/)offscreen(\/|$)/.test(raw);
}

function isAllowedEdge(edge: OffscreenEdge): boolean {
  const normalized = normalizeTarget(edge.spec, edge.file);
  return ALLOWED_OFFSCREEN_EDGES.some(
    (entry) =>
      (entry.kind === undefined || entry.kind === edge.kind) && normalized.endsWith(entry.spec),
  );
}

/**
 * @returns repo-relative POSIX paths of every .ts source under src/dashboard,
 * including __tests__ (the known violation lives in a test).
 */
function collectDashboardSources(dir: string = DASHBOARD_DIR, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    let st: Stats | undefined;
    try {
      st = statSync(full);
    } catch {
      continue; // broken symlink
    }
    if (st.isDirectory()) {
      collectDashboardSources(full, acc);
    } else if (st.isFile() && entry.endsWith('.ts')) {
      const rel = relative(REPO_ROOT, full).split(sep).join('/');
      if (rel === SELF_FILE) continue; // detector unit-test strings, not edges
      acc.push(rel);
    }
  }
  return acc;
}

/** All unsanctioned dashboard → offscreen runtime edges in the real tree. */
function unsanctionedEdges(files: string[]): OffscreenEdge[] {
  return files
    .flatMap((file) => scanOffscreenEdges(file, readFileSync(join(REPO_ROOT, file), 'utf-8')))
    .filter(
      (edge) =>
        targetsOffscreen(normalizeTarget(edge.spec, edge.file), edge.spec) &&
        !isAllowedEdge(edge),
    );
}

describe('dashboard → offscreen layer gate (PBI 2026-12-06-01)', () => {
  it('collects the real dashboard tree including tests, so a broken collector cannot pass silently', () => {
    const files = collectDashboardSources();
    expect(files.length).toBeGreaterThan(0);
    // The file holding the first caught violation: if collection silently
    // skips __tests__, this goes first.
    expect(files).toContain(
      'src/dashboard/panels/asyncData/__tests__/sqliteHistoryQuery.test.ts',
    );
    // The only collection exemption is this pin file itself (its detector
    // strings are string literals, not edges).
    expect(files).not.toContain(SELF_FILE);
  });

  it('keeps the self-exemption load-bearing: this file really does contain an offscreen literal', () => {
    const selfSource = readFileSync(join(REPO_ROOT, SELF_FILE), 'utf-8');
    // Detector unit-test strings mention offscreen paths (string context, not
    // real edges). If this ever becomes false, the SELF_FILE exemption is dead
    // weight: remove it from the collector.
    expect(selfSource).toContain('offscreen/queryPlan.js');
  });

  it('keeps src/dashboard free of runtime imports into offscreen', () => {
    const files = collectDashboardSources();
    expect(files.length).toBeGreaterThan(0);
    const violations = unsanctionedEdges(files);
    const detail = violations.map(
      (v) => `${v.file}:${v.line} (${v.kind}) ${v.spec} :: ${v.statement}`,
    );
    expect(
      violations,
      `dashboard → offscreen runtime imports — move the shared predicate to src/utils/ (neutral layer, tagLike.ts precedent PBI 2026-11-02-02):
${detail.join('\n')}`,
    ).toEqual([]);
  });
});

describe('offscreen gate detector pins (direct input, no tree fixtures)', () => {
  const file = 'src/dashboard/panels/asyncData/__tests__/sample.ts';
  const detect = (source: string): OffscreenEdge[] =>
    scanOffscreenEdges(file, source).filter((edge) =>
      targetsOffscreen(normalizeTarget(edge.spec, edge.file), edge.spec),
    );

  it('detects every runtime syntax form it exists to catch', () => {
    expect(
      detect("import { tagMatchesFilter } from '../../../../offscreen/queryPlan.js';\n"),
    ).toHaveLength(1);
    expect(detect("export { A } from '../../../../offscreen/x.js';\n")).toHaveLength(1);
    expect(detect("import '../../../../offscreen/x.js';\n")).toHaveLength(1);
    expect(detect("await import('../../../../offscreen/x.js');\n")).toHaveLength(1);
    expect(detect("import { AI_X, type A } from '../../../../offscreen/x.js';\n")).toHaveLength(
      1,
    );
  });

  it('never flags type-only forms (no runtime edge)', () => {
    expect(detect("import type { A } from '../../../../offscreen/x.js';\n")).toEqual([]);
    expect(detect("import { type A } from '../../../../offscreen/x.js';\n")).toEqual([]);
    expect(detect("export type { A } from '../../../../offscreen/x.js';\n")).toEqual([]);
  });

  it('ignores comment mentions of offscreen paths', () => {
    expect(detect("// from '../../../../offscreen/x.js'\n")).toEqual([]);
    expect(
      detect("/**\n * old: import { A } from '../../../../offscreen/x.js';\n */\n"),
    ).toEqual([]);
  });
});
