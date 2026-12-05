/**
 * aiLimits.ts
 * AIプロバイダーのトークン制限管理
 */

import { PROVIDER_ALLOWLIST_ROWS } from './storage/providerAllowlist.js';

// Per-provider token caps, derived from the allowlist rows (PBI 2026-12-05-07):
// the cap lives on the row's maxTokens attribute — the same rows
// background/ai/providerCatalog.ts spreads into PROVIDER_CATALOG — so adding
// a provider never edits this file. This module stays in src/utils, so it
// derives from the low-tier table, not from the catalog (a static or dynamic
// utils -> background import is a layer inversion the utils-layer-boundary
// lint rule rejects). The triangle pin
// (src/__tests__/providerTrianglePin.test.ts) verifies the derivation end to
// end: the derived key set must equal the PROVIDER_CATALOG key set. A row
// without a cap cannot become a catalog id (defineCatalogEntry throws at
// module load), so a catalog id missing here is a seam bug, and an extra key
// is impossible by construction. Former hand-listed rows (openrouter/
// perplexity/groq/anthropic/claude/localai) resolved to no slot id and were
// dead caps; the built-in AI client reads its cap through 'built-in-ai', the
// id it actually is.
export const PROVIDER_MAX_TOKENS = new Map<string, number>(
  PROVIDER_ALLOWLIST_ROWS.flatMap((row): Array<[string, number]> =>
    row.maxTokens === undefined ? [] : [[row.id, row.maxTokens]],
  ),
);

// グローバル安全上限
export const GLOBAL_MAX_TOKENS = 16000;

// 最小トークン数
export const MIN_TOKENS = 10;

/**
 * トークン数を検証し、有効な範囲に制限する
 * @param tokens - 検証するトークン数
 * @param providerId - プロバイダーID
 * @returns 検証済みのトークン数
 */
export function validateMaxTokens(tokens: number, providerId: string): number {
    // NaN, undefined, nullの処理
    if (isNaN(tokens) || tokens == null) {
        return 1000; // デフォルト値
    }

    // 最小値の検証
    if (tokens < MIN_TOKENS) {
        return MIN_TOKENS;
    }

    // プロバイダー別上限の取得
    const providerLimit = PROVIDER_MAX_TOKENS.get(providerId) || GLOBAL_MAX_TOKENS;

    // 最大値の検証
    return Math.min(tokens, providerLimit);
}

/**
 * プロバイダーの最大トークン数を取得する
 * @param providerId - プロバイダーID
 * @returns 最大トークン数（プロバイダー未定義の場合はグローバル上限）
 */
export function getProviderMaxTokens(providerId: string): number {
    return PROVIDER_MAX_TOKENS.get(providerId) || GLOBAL_MAX_TOKENS;
}

/**
 * グローバル最大トークン数を取得する
 * @returns グローバル最大トークン数
 */
export function getGlobalMaxTokens(): number {
    return GLOBAL_MAX_TOKENS;
}