/**
 * background-dashboard-import-pin.test.ts
 * PBI 2026-12-06-01 ― background → dashboard 方向の機械ゲート。
 *
 * LAYERS.md は background から dashboard への依存を上向き依存として禁じるが、
 * 検査は dashboard → background 方向にしかなく、background テスト 4 件が
 * dashboard 本体モジュールを runtime import する逆辺が常態化していた
 * (providerCatalog.test.ts:21-22、sessionReminderCandidates.test.ts:22-23、
 * markdownJoinSafety.test.ts:5、dashboardSqliteHandlers-append.test.ts:88)。
 * テスト内の逆辺は本番の層結合を作らないが、dashboard 側のリファクタリングが
 * background テストを壊す結合を生み、逆辺の正常化につながる。
 *
 * 本ゲートは src/background/ 配下の全 .ts (テスト含む) を実ツリー走査し、
 * dashboard 宛の runtime 辺 (静的・side-effect・動的) を検出する。既存 4 件は
 * 理由付きで許可リスト化 (grandfathered) し、新規追加は赤になる。許可の
 * 追加は LAYERS.md 機械検査節への理由記録を伴うこと。
 * `import type` は対象外 (dashboard pin と同一方針)。
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync, type Stats } from 'node:fs';
import { join, relative, sep, posix } from 'node:path';
import { repoRootFromUrl } from '../../../testDir/repoRoot.js';

type ImportKind = 'static' | 'dynamic';

interface DashboardEdge {
  file: string;
  line: number;
  spec: string;
  kind: ImportKind;
  statement: string;
}

interface AllowEntry {
  spec: string;
  kind?: ImportKind;
  reason: string;
}

const ALLOWED_DASHBOARD_EDGES: readonly AllowEntry[] = [
  {
    spec: 'dashboard/settings/customPromptManager.js',
    kind: 'static',
    reason:
      'providerCatalog.test.ts:21 — AI プロンプト生成の test-only 検証 (background テストが dashboard の純粋関数を借用。dashboard 本体の変更で壊れる結合のため、新規は utils 層への hoist を検討)',
  },
  {
    spec: 'dashboard/aiProviderCatalogView.js',
    kind: 'static',
    reason:
      'providerCatalog.test.ts:22 — catalog 派生の順序 pin (view 側の表示順と catalog の一致検証。新規は utils 層への hoist を検討)',
  },
  {
    spec: 'dashboard/sessionTimelineAggregate.js',
    kind: 'static',
    reason:
      'sessionReminderCandidates.test.ts:22 — 集計ロジックの test-only 再利用 (新規は utils 層への hoist を検討)',
  },
  {
    spec: 'dashboard/sessionTimelinePanel.js',
    kind: 'static',
    reason:
      'sessionReminderCandidates.test.ts:23 — 除外判定の test-only 再利用 (新規は utils 層への hoist を検討)',
  },
  {
    spec: 'dashboard/markdownExport.js',
    kind: 'static',
    reason:
      'markdownJoinSafety.test.ts:5 — 結合安全性の test-only 検証 (純粋関数の借用。新規は utils 層への hoist を検討)',
  },
  {
    spec: 'dashboard/obsidianFormatter.js',
    kind: 'static',
    reason:
      'dashboardSqliteHandlers-append.test.ts:88 — append 整形の test-only 検証 (純粋関数の借用。新規は utils 層への hoist を検討)',
  },
];

const REPO_ROOT = repoRootFromUrl(import.meta.url);
const BACKGROUND_DIR = join(REPO_ROOT, 'src', 'background');

/** Detector fixture note: unit-test literals below use 3-level specs that
 * resolve to src/dashboard/* only from the 3-deep sample file. From this
 * pin file's own depth (src/background/__tests__ = 2 deep) they resolve
 * above src/ and never match, so no self-exemption is needed. If you add a
 * fixture literal, keep it non-resolving from this file's depth. */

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

function scanDashboardEdges(file: string, source: string): DashboardEdge[] {
  const text = stripCommentLines(source);
  const edges: DashboardEdge[] = [];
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

function targetsDashboard(normalized: string, raw: string): boolean {
  if (raw.startsWith('.')) {
    return normalized === 'src/dashboard' || normalized.startsWith('src/dashboard/');
  }
  return /(^|\/)dashboard(\/|$)/.test(raw);
}

function isAllowedEdge(edge: DashboardEdge): boolean {
  const normalized = normalizeTarget(edge.spec, edge.file);
  return ALLOWED_DASHBOARD_EDGES.some(
    (entry) =>
      (entry.kind === undefined || entry.kind === edge.kind) && normalized.endsWith(entry.spec),
  );
}

function collectBackgroundSources(dir: string = BACKGROUND_DIR, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    let st: Stats | undefined;
    try {
      st = statSync(full);
    } catch {
      continue; // broken symlink
    }
    if (st.isDirectory()) {
      collectBackgroundSources(full, acc);
    } else if (st.isFile() && entry.endsWith('.ts')) {
      acc.push(relative(REPO_ROOT, full).split(sep).join('/'));
    }
  }
  return acc;
}

function unsanctionedEdges(files: string[]): DashboardEdge[] {
  return files
    .flatMap((file) => scanDashboardEdges(file, readFileSync(join(REPO_ROOT, file), 'utf-8')))
    .filter(
      (edge) =>
        targetsDashboard(normalizeTarget(edge.spec, edge.file), edge.spec) &&
        !isAllowedEdge(edge),
    );
}

describe('background → dashboard layer gate (PBI 2026-12-06-01)', () => {
  it('collects the real background tree including tests, so a broken collector cannot pass silently', () => {
    const files = collectBackgroundSources();
    expect(files.length).toBeGreaterThan(0);
    expect(files).toContain('src/background/ai/__tests__/providerCatalog.test.ts');
  });

  it('keeps src/background free of runtime imports into dashboard beyond the grandfathered test-only precedents', () => {
    const files = collectBackgroundSources();
    expect(files.length).toBeGreaterThan(0);
    const violations = unsanctionedEdges(files);
    const detail = violations.map(
      (v) => `${v.file}:${v.line} (${v.kind}) ${v.spec} :: ${v.statement}`,
    );
    expect(
      violations,
      `background → dashboard runtime imports outside the allowlist — hoist the shared pure function to src/utils/ (neutral layer), or record a reasoned entry above AND in dev-docs/LAYERS.md 機械検査節:
${detail.join('\n')}`,
    ).toEqual([]);
  });
});

describe('dashboard gate detector pins (direct input, no tree fixtures)', () => {
  const file = 'src/background/ai/__tests__/sample.ts';
  const detect = (source: string): DashboardEdge[] =>
    scanDashboardEdges(file, source).filter((edge) =>
      targetsDashboard(normalizeTarget(edge.spec, edge.file), edge.spec),
    );

  it('detects every runtime syntax form it exists to catch', () => {
    expect(
      detect("import { asPromptProvider } from '../../../dashboard/settings/customPromptManager.js';\n"),
    ).toHaveLength(1);
    expect(detect("export { A } from '../../../dashboard/x.js';\n")).toHaveLength(1);
    expect(detect("import '../../../dashboard/x.js';\n")).toHaveLength(1);
    expect(detect("await import('../../../dashboard/x.js');\n")).toHaveLength(1);
  });

  it('never flags type-only forms (no runtime edge)', () => {
    expect(detect("import type { A } from '../../../dashboard/x.js';\n")).toEqual([]);
    expect(detect("import { type A } from '../../../dashboard/x.js';\n")).toEqual([]);
  });

  it('ignores comment mentions of dashboard paths', () => {
    expect(detect("// from '../../../dashboard/x.js'\n")).toEqual([]);
  });
});
