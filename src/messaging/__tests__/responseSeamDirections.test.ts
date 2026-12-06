/**
 * responseSeamDirections.test.ts
 * PBI 2026-12-06-04 (spike verdict: keep dispersed) — dispersion freeze pin.
 *
 * ask/report 応答パイプライン (validate → normalize → repack → send) は
 * 5 モジュールに分散する。これは重複ではなく責務分離である、という裁定
 * (PBI 本文の責務対応表を参照) を機械的に固定する:
 *
 * - 汎用 send seam (gatewayFactory / sendWithPolicy / normalizeGatewayResponse)
 *   はドメイン語彙 (responseCanonical / validators / responseRepack) を
 *   import しない。send 機構の変更が特定ドメインに引きずられないため。
 * - view seam (responseRepack) は送信機構 (gatewayFactory / messageTransport)
 *   と検証器 (validators) を import しない。view 変更が送信・検証に
 *   波及しないため。型のみの参照 (responseCanonical の型、SendFailure) は
 *   辺ではなく、許可する。
 * - validators → responseCanonical の参照は設計上の seam (共有述語) であり、
 *   許容する。逆 (responseCanonical → validators) は禁止。
 *
 * 集約案 (responseShapes.ts への 2 モジュール統合) は却下:
 * normalizeGatewayResponse は全 gateway 共通の輸送ガードであり、
 * responseRepack は dashboard view の写像である。統合は「変わる理由」の
 * 異なる変更を同一モジュールに結びつける過剰共通化になる。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRootFromUrl } from '../../../testDir/repoRoot.js';

const REPO_ROOT = repoRootFromUrl(import.meta.url);
const MESSAGING_DIR = join(REPO_ROOT, 'src', 'messaging');

function sourceOf(base: string): string {
  return readFileSync(join(MESSAGING_DIR, base), 'utf-8');
}

const RUNTIME_IMPORT_RE = /^\s*(?:import|export)(?! type\b)[^;]*?from\s*'([^']+)'/gm;

/** Runtime import specifiers in `source` (type-only imports excluded). */
function runtimeImports(source: string): string[] {
  return [...source.matchAll(RUNTIME_IMPORT_RE)].map((m) => m[1] as string);
}

describe('ask/report response seam directions (PBI 2026-12-06-04: keep dispersed)', () => {
  it('keeps the generic send seam domain-free', () => {
    for (const base of ['gatewayFactory.ts', 'sendWithPolicy.ts', 'normalizeGatewayResponse.ts']) {
      const specs = runtimeImports(sourceOf(base));
      expect(
        specs.filter((s) => s.includes('responseCanonical') || s.includes('validators') || s.includes('responseRepack')),
        `${base} must not runtime-import domain vocabulary (responseCanonical/validators/responseRepack)`,
      ).toEqual([]);
    }
  });

  it('keeps the view seam send- and validator-free', () => {
    const specs = runtimeImports(sourceOf('responseRepack.ts'));
    expect(
      specs.filter(
        (s) =>
          s.includes('gatewayFactory') || s.includes('messageTransport') || s.includes('validators'),
      ),
      'responseRepack.ts must not runtime-import send mechanics or validators',
    ).toEqual([]);
  });

  it('keeps the validator → canonical direction one-way', () => {
    const canonicalSpecs = runtimeImports(sourceOf('responseCanonical.ts'));
    expect(
      canonicalSpecs.filter((s) => s.includes('validators')),
      'responseCanonical.ts must not import validators (shared predicates flow validators → canonical only)',
    ).toEqual([]);
  });
});
