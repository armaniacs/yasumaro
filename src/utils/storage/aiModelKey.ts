// @layer 1 — provider → settings-key resolution for AI model configuration
/**
 * aiModelKey.ts (utils/storage)
 * Shared provider → settings-key resolution for AI model configuration.
 *
 * Moved back here from background/ai (PBI 2026-12-06-03): the PBI 2026-09-21-06
 * move to background/ai was forced because the resolver reads the provider
 * catalog, which lived in background/ai. The catalog's pure core now lives in
 * the neutral ./providerCatalogData.ts, so this resolver returns to the low
 * tier next to the rows it reads. background/ai/providerCatalog.ts re-exports
 * nothing here; importers read this module directly.
 *
 * The provider catalog (providerCatalogData.ts) is the single source of truth:
 * every entry carries its modelKey, so no string-derivation fallback exists.
 * Unknown providers (unreachable via the catalog-driven UI) fall back to the
 * generic PROVIDER_MODEL key — fail-closed rather than guessing a stem.
 */

import { StorageKeys, type Settings } from './types.js';
import { getRegistryEntry } from './providerCatalogData.js';

/**
 * Resolve the settings key holding a provider's model.
 * Every catalog provider returns its own modelKey; unknown providers fall
 * back to the generic provider_model key.
 */
export function resolveModelKey(provider: string): string {
    const entry = getRegistryEntry(provider);
    if (entry?.modelKey) {
        return entry.modelKey;
    }
    return StorageKeys.PROVIDER_MODEL;
}

/**
 * AiModelKey (PBI 2026-10-16-10: 値オブジェクト化)
 *
 * provider → settings-key 解決の値オブジェクト版。素のstringキー (resolveModelKey
 * の戻り値) を持ち歩くと「どのproviderのキーか」が落ち、Adapter・RemoteAIService
 * の各所で `settings[key]` 直読みが散る。ここにproviderとkeyを束ね、モデル値の
 * 読取りも集約する。resolveModelKey は既存呼出し互換のため残す (委譲はしない —
 * catalog SSOTの単一実装はあの関数のまま)。
 */
export class AiModelKey {
    private constructor(
        /** 解決対象のproviderId。 */
        public readonly provider: string,
        /** providerのモデルを保持するsettingsキー。 */
        public readonly key: string,
    ) {}

    /** catalog解決で1個作る唯一の作り方。未知providerは汎用キーに倒す。 */
    public static for(provider: string): AiModelKey {
        return new AiModelKey(provider, resolveModelKey(provider));
    }

    /** 同一providerのキー同士だけ等価。 */
    public equals(other: AiModelKey): boolean {
        return this.provider === other.provider && this.key === other.key;
    }

    /** blobからモデル値を読む。未設定・空文字は未設定扱い。 */
    public readModel(settings: Settings): string | undefined {
        const model = (settings as unknown as Record<string, unknown>)[this.key];
        return typeof model === 'string' && model.length > 0 ? model : undefined;
    }
}
