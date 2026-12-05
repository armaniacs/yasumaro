/**
 * dashboard-background-import-pin.test.ts
 * PBI 2026-12-05-04 ― dashboard → background 依存の機械ゲート
 * (PBI 2026-12-05-03 の先行簡易 pin を拡張した完成形)。
 *
 * LAYERS.md 依存ルール節の宣言: dashboard → background の runtime import は、
 * 純粋定数・型・カタログ表に限り許容する。加えて LAYERS.md に記録済みの
 * 動的例外的経路が 4 件ある (resend Sender / gistSyncTarget / offscreenGateway /
 * aiServiceFactory)。本ゲートは src/dashboard/ 配下の全 .ts (実コード) を走査し、
 * background 宛の runtime 辺を検出する:
 *
 *   - 静的: `import ... from` / `export ... from` / side-effect `import '...'`
 *   - 動的: `import('...')` (messaging の layer-boundary ゲートと異なり対象内)
 *
 * `import type` と inline 型のみの節 (`import { type X } from`) は runtime 辺を
 * 持たないため対象外。テストコード (`__tests__` 配下) も対象外: テストは
 * production の層結合を作らず、vi.mock によるパス参照が通常存在するため
 * (messaging 前例と eslint ブロックの ignores と同一方針)。
 *
 * 許可リストの SSOT は dev-docs/LAYERS.md (機械検査節に理由付きで全エントリを
 * 記録)。本ファイルの ALLOWED_BACKGROUND_EDGES はその機械側の鏡であり、
 * エントリ追加は LAYERS.md 更新を伴うこと。
 *
 * 走査は repoRootFromUrl 経由で常に実ツリーを読む (Stryker サンドボックスの
 * instrumented copy を読まない)。収集 0 件で落ちる (自壊防止)。
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync, type Stats } from 'node:fs';
import { join, relative, sep, posix } from 'node:path';
import { repoRootFromUrl } from '../../../testDir/repoRoot.js';

/** Runtime edge kinds the gate distinguishes. `import type` is not an edge. */
type ImportKind = 'static' | 'dynamic';

interface BackgroundEdge {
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
 * Sanctioned precedents (PBI 2026-12-05-04). Fixed from the actual
 * 03-completed tree scan; every entry is recorded with its reason in
 * dev-docs/LAYERS.md 機械検査節. `kind` binds an entry to one edge kind:
 * a static import of a dynamic-only module (or vice versa) is a NEW
 * violation, not a precedent.
 */
interface AllowEntry {
  /** Suffix of the depth-normalized repo-relative target path. */
  spec: string;
  kind?: ImportKind;
  reason: string;
}

const ALLOWED_BACKGROUND_EDGES: readonly AllowEntry[] = [
  {
    spec: 'background/ai/providerCatalog.js',
    kind: 'static',
    reason:
      'PROVIDER_CATALOG / PROVIDER_VIEW_METADATA / resolveRecommendedModel / getRegistryEntry / ProviderCatalog ― カタログ表とその派生関数 (宣言済み前例、現行 9 辺)',
  },
  {
    spec: 'background/ai/aiModelKey.js',
    kind: 'static',
    reason: 'resolveModelKey ― モデルキー派生関数 (providerCatalog カタログ族の前例、aiTestRunner.ts)',
  },
  {
    spec: 'background/aiTestProgressNotifier.js',
    kind: 'static',
    reason: 'AI_TEST_PROGRESS_MESSAGE_TYPE メッセージ型定数 (カタログ表族の前例、aiTestProgressClient.ts)',
  },
  {
    spec: 'background/webhookExport/webhookExportSender.js',
    kind: 'dynamic',
    reason:
      'resend 送信実行 (webhookExportSettings.ts defaultResend)。LAYERS.md 記録済みの例外的動的経路で、静的化は新規違反',
  },
  {
    spec: 'background/syncTargets/gistSyncTarget.js',
    kind: 'dynamic',
    reason: 'gist 同期の SW 実行委譲 (gistSettings.ts)。SW 寄せは別テーマの既存動的辺',
  },
  {
    spec: 'background/sqlite/offscreenGateway.js',
    kind: 'dynamic',
    reason: 'SQLite offscreen gateway の動的解決 (gistSettings.ts)。SW 寄せは別テーマの既存動的辺',
  },
  {
    spec: 'background/ai/aiServiceFactory.js',
    kind: 'dynamic',
    reason: 'AI ファクトリの遅延解決 (importLogsAiRepairClient.ts)。SW 寄せは別テーマの既存動的辺',
  },
];

// Source-scanning gate: always read the real repo tree, even when this test
// itself runs from inside a Stryker sandbox copy (instrumented sources would
// poison the pins).
const REPO_ROOT = repoRootFromUrl(import.meta.url);
const DASHBOARD_DIR = join(REPO_ROOT, 'src', 'dashboard');

/**
 * Lines an executable import never starts on (line comments, block-comment
 * openers, JSDoc continuations). Same exclusion as
 * src/__tests__/tagcooccur-layer-direction.test.ts; a JSDoc that records an
 * old path must not be flagged.
 */
const COMMENT_LINE_RE = /^\s*(?:\/\/|\/\*|\*|#|<!--)/;

/**
 * Static import / re-export reaching a specifier. The keyword sits at a line
 * start; `import type` / `export type` are rejected by the lookahead. The
 * span to `from` stops at `;` so a from-less (side-effect) import cannot
 * swallow a later statement's specifier. Newlines inside the span are what
 * make multi-line imports (aiProviderCatalogView.ts) match.
 */
const STATIC_FROM_SRC =
  '((?:^|\\n)\\s*(?:import|export)(?:\\s+(?!type\\b)|\\{)[^;]*?from\\s*)[\'"]([^\'"]+)[\'"]';

/** Side-effect import (`import '...'`, no from clause): a pure runtime edge. */
const SIDE_EFFECT_SRC = '((?:^|\\n)\\s*import\\s*)[\'"]([^\'"]+)[\'"]';

/** Dynamic `import('...')`, including `await import('...')`. */
const DYNAMIC_SRC = '\\bimport\\s*\\(\\s*[\'"]([^\'"]+)[\'"]';

/** Blank out comment lines (keeping every newline) so path mentions in JSDoc can never match. */
function stripCommentLines(source: string): string {
  return source
    .split('\n')
    .map((line) => (COMMENT_LINE_RE.test(line) ? '' : line))
    .join('\n');
}

/** 1-based line of `index` in `text` (newline count is preserved by stripCommentLines). */
function lineAt(text: string, index: number): number {
  return text.slice(0, index).split('\n').length;
}

/**
 * True when the whole brace clause is inline type-only (`import { type A } from`,
 * `export { type A } from`): no runtime edge. A mixed clause
 * (`import { X, type A } from`) is a runtime edge because of X.
 */
function isTypeOnlyClause(statementHead: string): boolean {
  const clause = statementHead.match(/^\s*(?:import|export)\s*\{([^}]*)\}\s*from\s*$/);
  if (clause === null || clause[1] === undefined) return false;
  const specifiers = clause[1]
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '');
  return specifiers.length > 0 && specifiers.every((s) => s.startsWith('type '));
}

/**
 * Pure detector: every background-targeting runtime edge in `source`.
 * `file` is the repo-relative POSIX path used for depth normalization.
 */
function scanBackgroundEdges(file: string, source: string): BackgroundEdge[] {
  const text = stripCommentLines(source);
  const edges: BackgroundEdge[] = [];
  const push = (kind: ImportKind, head: string, spec: string, index: number): void => {
    edges.push({
      file,
      line: lineAt(text, index),
      spec,
      kind,
      statement: `${head}'${spec}'`.trim().replace(/\s+/g, ' '),
    });
  };
  // Fresh regex per call: shared `g` state must never leak between files.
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

/**
 * Resolve a relative specifier against the importing file so `../background/`
 * and `../../../background/` land on the same allowlist entry.
 */
function normalizeTarget(spec: string, file: string): string {
  if (!spec.startsWith('.')) return spec;
  return posix.normalize(posix.join(posix.dirname(file), spec));
}

function targetsBackground(normalized: string, raw: string): boolean {
  if (raw.startsWith('.')) {
    return normalized === 'src/background' || normalized.startsWith('src/background/');
  }
  return /(^|\/)background(\/|$)/.test(raw);
}

function isAllowedEdge(edge: BackgroundEdge): boolean {
  const normalized = normalizeTarget(edge.spec, edge.file);
  return ALLOWED_BACKGROUND_EDGES.some(
    (entry) =>
      (entry.kind === undefined || entry.kind === edge.kind) && normalized.endsWith(entry.spec),
  );
}

/** @returns repo-relative POSIX paths of every .ts source under src/dashboard (no __tests__). */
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
      // Tests never create production layer coupling and legitimately
      // reference background paths (vi.mock, fixtures): out of scope.
      if (entry === '__tests__') continue;
      collectDashboardSources(full, acc);
    } else if (st.isFile() && entry.endsWith('.ts')) {
      acc.push(relative(REPO_ROOT, full).split(sep).join('/'));
    }
  }
  return acc;
}

/** All unsanctioned dashboard → background runtime edges in the real tree. */
function unsanctionedEdges(files: string[]): BackgroundEdge[] {
  return files
    .flatMap((file) => scanBackgroundEdges(file, readFileSync(join(REPO_ROOT, file), 'utf-8')))
    .filter(
      (edge) =>
        targetsBackground(normalizeTarget(edge.spec, edge.file), edge.spec) && !isAllowedEdge(edge),
    );
}

describe('dashboard → background layer gate (PBI 2026-12-05-04)', () => {
  it('collects the real dashboard tree, so a broken collector cannot pass silently', () => {
    const files = collectDashboardSources();
    expect(files.length).toBeGreaterThan(0);
    // The runner holding two of the sanctioned precedents: if collection
    // silently scans the wrong root, this goes first.
    expect(files).toContain('src/dashboard/aiTestRunner.ts');
  });

  it('keeps src/dashboard free of runtime imports into background beyond the sanctioned precedents', () => {
    const files = collectDashboardSources();
    expect(files.length).toBeGreaterThan(0);
    const violations = unsanctionedEdges(files);
    const detail = violations.map(
      (v) => `${v.file}:${v.line} (${v.kind}) ${v.spec} :: ${v.statement}`,
    );
    expect(
      violations,
      `dashboard → background runtime imports outside the LAYERS.md allowlist — move shared code to src/utils/ (neutral layer), or add a reasoned entry to dev-docs/LAYERS.md 機械検査節 AND ALLOWED_BACKGROUND_EDGES above:
${detail.join('\n')}`,
    ).toEqual([]);
  });
});

describe('gate detector pins (direct input, no tree fixtures)', () => {
  const file = 'src/dashboard/sample.ts';
  const detect = (source: string): BackgroundEdge[] =>
    scanBackgroundEdges(file, source).filter((edge) =>
      targetsBackground(normalizeTarget(edge.spec, edge.file), edge.spec),
    );

  it('detects every runtime syntax form it exists to catch', () => {
    expect(detect("import { A } from '../background/x.js';\n")).toHaveLength(1);
    expect(detect('import { A } from "../background/x.js";\n')).toHaveLength(1);
    expect(detect("export { A } from '../background/x.js';\n")).toHaveLength(1);
    expect(detect("export * from '../background/x.js';\n")).toHaveLength(1);
    // Side-effect import (no from clause): a pure runtime edge.
    expect(detect("import '../background/x.js';\n")).toHaveLength(1);
    // Dynamic import, including await import().
    expect(detect("await import('../background/x.js');\n")).toHaveLength(1);
    // Multi-line import (aiProviderCatalogView.ts form).
    expect(
      detect("import {\n  PROVIDER_CATALOG,\n  type Entry,\n} from '../background/ai/x.js';\n"),
    ).toHaveLength(1);
    // Kind is pinned per form: static entries must not cover dynamic edges.
    expect(detect("import '../background/x.js';\n")[0]?.kind).toBe('static');
    expect(detect("await import('../background/x.js');\n")[0]?.kind).toBe('dynamic');
  });

  it('never flags type-only forms (no runtime edge)', () => {
    expect(detect("import type { A } from '../background/x.js';\n")).toEqual([]);
    expect(detect("import type A from '../background/x.js';\n")).toEqual([]);
    expect(detect("export type { A } from '../background/x.js';\n")).toEqual([]);
    // Multi-line type-only import.
    expect(detect("import {\n  type A,\n  type B,\n} from '../background/x.js';\n")).toEqual([]);
    // Inline type-only clause.
    expect(detect("import { type A } from '../background/x.js';\n")).toEqual([]);
    // Mixed clause keeps its runtime binding: a real edge.
    expect(detect("import { AI_X, type A } from '../background/x.js';\n")).toHaveLength(1);
    // The protocol vocabulary lives in the neutral messaging layer, not background.
    expect(detect("import { CURRENT_PROTOCOL_VERSION } from '../../messaging/protocol.js';\n")).toEqual(
      [],
    );
  });

  it('ignores comment mentions of background paths', () => {
    expect(detect("// from '../background/x.js'\n")).toEqual([]);
    // JSDoc that records where a module used to live (tagcooccur precedent).
    expect(detect("/**\n * old: import { A } from '../background/x.js';\n */\n")).toEqual([]);
    expect(detect(" * moved from '../background/x.js' to utils\n")).toEqual([]);
    // Dynamic-import mention inside a comment.
    expect(detect("// const m = await import('../background/x.js');\n")).toEqual([]);
  });
});

describe('allowlist matching pins (direct input, no tree fixtures)', () => {
  const edgeOf = (source: string, file: string): BackgroundEdge => {
    const edges = scanBackgroundEdges(file, source);
    expect(edges).toHaveLength(1);
    return edges[0] as BackgroundEdge;
  };

  it('normalizes relative depth so different ../ depths hit the same entry', () => {
    const shallow = edgeOf(
      "import { PROVIDER_CATALOG } from '../background/ai/providerCatalog.js';",
      'src/dashboard/cspSettings.ts',
    );
    const deep = edgeOf(
      "import { PROVIDER_CATALOG } from '../../../background/ai/providerCatalog.js';",
      'src/dashboard/panels/diagnostic/diagnosticsPanel.ts',
    );
    expect(normalizeTarget(shallow.spec, shallow.file)).toBe('src/background/ai/providerCatalog.js');
    expect(normalizeTarget(deep.spec, deep.file)).toBe('src/background/ai/providerCatalog.js');
    expect(isAllowedEdge(shallow)).toBe(true);
    expect(isAllowedEdge(deep)).toBe(true);
  });

  it('rejects background paths outside the allowlist', () => {
    const edge = edgeOf(
      "import { buildOfflineRetryRequest } from '../background/recordRequestBuilder.js';",
      'src/dashboard/sample.ts',
    );
    expect(targetsBackground(normalizeTarget(edge.spec, edge.file), edge.spec)).toBe(true);
    expect(isAllowedEdge(edge)).toBe(false);
  });

  it('binds static entries to static edges: dynamic use of a catalog module is a violation', () => {
    const edge = edgeOf(
      "const m = await import('../background/ai/providerCatalog.js');",
      'src/dashboard/sample.ts',
    );
    expect(edge.kind).toBe('dynamic');
    expect(isAllowedEdge(edge)).toBe(false);
  });

  it('binds dynamic entries to dynamic edges: static use of the Sender is a violation', () => {
    const allowed = edgeOf(
      "const { sendWebhookExport } = await import('../background/webhookExport/webhookExportSender.js');",
      'src/dashboard/webhookExportSettings.ts',
    );
    expect(allowed.kind).toBe('dynamic');
    expect(isAllowedEdge(allowed)).toBe(true);
    const violation = edgeOf(
      "import { sendWebhookExport } from '../background/webhookExport/webhookExportSender.js';",
      'src/dashboard/webhookExportSettings.ts',
    );
    expect(violation.kind).toBe('static');
    expect(isAllowedEdge(violation)).toBe(false);
  });
});
