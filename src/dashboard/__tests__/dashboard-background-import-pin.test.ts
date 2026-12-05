/**
 * dashboard-background-import-pin.test.ts
 * PBI 2026-12-05-03 ― layer pin (pbi/2026-12-05-04 の先行簡易版).
 *
 * LAYERS.md 依存ルール節は「dashboard → background の静的 import は、
 * 純粋定数・型・カタログ表に限り許容する」と宣言する。webhookExport の
 * 共有部 (settings / destinations / history / crypto / payload) は
 * src/utils/storage/ へ移設済みで、dashboard の webhookExport 経路が
 * background に置くのは resend 用 Sender の動的 import 1 件のみ
 * (LAYERS.md 依存ルール節に例外的経路として記録)。動的 import は
 * `from` 節を持たないため、静的 import (`import ... from`) と再エクスポート
 * (`export ... from`) のみを走査すれば Sender 動的 import を誤検出しない。
 *
 * Pin: src/dashboard/ 配下 (__tests__ を除く) の .ts から ../background/
 * への静的 runtime import は、下記 ALLOWED に載る宣言済み前例を除き 0 件。
 * import type (文頭の `import type` と inline `{ type X }` の両方) は
 * runtime 辺を持たないため対象外。
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Static import / re-export statements with their source specifiers. Dynamic `import(...)` carries no `from` and is never matched. */
const STATIC_FROM_RE = /((?:^|\n)\s*(?:import|export)\s+(?!type\b)[\s\S]*?from\s*['"]([^'"]+)['"])/g;

/**
 * Sanctioned precedents declared in LAYERS.md 依存ルール節 (純粋定数・型・
 * カタログ表). pbi/2026-12-05-04 の機械ゲートが許可リストの SSOT を引継ぐ。
 * webhookExport はここに載らない: 移設後の webhookExport 経路で background
 * への静的辺は resend 用 Sender の動的 import のみ。
 */
const ALLOWED_BACKGROUND_SPECS: ReadonlyArray<{ spec: string; reason: string }> = [
  {
    spec: 'background/ai/providerCatalog.js',
    reason: 'カタログ表とその派生関数 (LAYERS.md 宣言済み前例 providerCatalog)',
  },
  {
    spec: 'background/ai/aiModelKey.js',
    reason: 'モデルキー定数と派生 (providerCatalog カタログ族の前例)',
  },
  {
    spec: 'background/aiTestProgressNotifier.js',
    reason: 'AI_TEST_PROGRESS_MESSAGE_TYPE メッセージ型定数 (カタログ表族の前例)',
  },
];

/** True for an inline type-only import clause (`import { type A, type B } from`): no runtime edge. */
function isInlineTypeOnlyClause(statement: string): boolean {
  const clause = statement.match(/^\s*import\s*\{([^}]*)\}\s*from/);
  if (clause === null || clause[1] === undefined) return false;
  const specifiers = clause[1].split(',').map((s) => s.trim()).filter((s) => s !== '');
  return specifiers.length > 0 && specifiers.every((s) => s.startsWith('type '));
}

function collectTsFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === '__tests__' || entry === '__snapshots__' || entry === 'helpers') continue;
      collectTsFiles(full, out);
    } else if (entry.endsWith('.ts')) {
      out.push(full);
    }
  }
  return out;
}

describe('dashboard → background 静的 runtime import pin (PBI 2026-12-05-03)', () => {
  it('src/dashboard 配下の ../background/ 静的 runtime import は宣言済み前例の 0 件', () => {
    const dashboardDir = join(process.cwd(), 'src', 'dashboard');
    const files = collectTsFiles(dashboardDir);
    expect(files.length).toBeGreaterThan(0);
    const violations: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, 'utf-8');
      for (const match of source.matchAll(STATIC_FROM_RE)) {
        const statement: string = match[1] ?? '';
        const spec: string = match[2] ?? '';
        const isBackground = spec.includes('/background/');
        if (!isBackground) continue;
        if (isInlineTypeOnlyClause(statement)) continue; // runtime 辺なし
        const allowed = ALLOWED_BACKGROUND_SPECS.some((entry) => spec.endsWith(entry.spec));
        if (!allowed) violations.push(`${file}: ${spec}`);
      }
    }
    // The resend Sender must stay a DYNAMIC import (`import('...')`), which
    // this scan cannot match by construction: the failure message pins the
    // rule (静的 runtime import 0 件) so a regression cannot hide behind the
    // exception.
    expect(violations).toEqual([]);
  });
});
