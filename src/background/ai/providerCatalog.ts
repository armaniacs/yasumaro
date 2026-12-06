/**
 * providerCatalog.ts (background/ai)
 * Strategy-construction half of the provider catalog (PBI 2026-12-06-03).
 *
 * Pure catalog data (rows, derivation, lookups, view metadata) lives in the
 * neutral src/utils/storage/providerCatalogData.ts so UI code never imports
 * the provider strategy graph. This module keeps strategy construction
 * (factories + createProviderStrategy) and re-exports the data half for
 * existing background importers.
 *
 * Adding a provider: the canonical checklist lives in the neutral module's
 * header (single home since PBI 2026-12-05-07, moved by PBI 2026-12-06-03).
 * CONTRIBUTING.md's "Security and Adding AI Providers" section links there.
 */

import { StorageKeys } from '../../utils/storage/types.js';
import type { Settings } from '../../utils/storage/types.js';
import type { AIProviderStrategy } from './providers/index.js';
import { GeminiProvider, BuiltInAiProvider } from './providers/index.js';
import { GenericOpenAICompatibleProvider } from './providers/OpenAIProvider.js';
import type { ProviderCatalogEntry } from '../../utils/storage/providerCatalogData.js';
import { resolveCatalogEntry } from '../../utils/storage/providerCatalogData.js';

export type {
    ProviderViewExtraFieldA11y,
    ProviderViewExtraField,
    ProviderViewMetadata,
    ProviderCatalogEntry,
    CatalogEntrySpec,
} from '../../utils/storage/providerCatalogData.js';
export {
    UnknownProviderError,
    defineCatalogEntry,
    PROVIDER_CATALOG,
    PROVIDER_VIEW_METADATA,
    getRegistryEntry,
    resolveCatalogEntry,
    resolveRecommendedModel,
    ProviderCatalog,
} from '../../utils/storage/providerCatalogData.js';

export { isAllowedProviderBaseUrl } from './providerSecurityPolicy.js';

export type ProviderStrategyFactory = (
  settings: Settings,
  providerId: string,
  entry: ProviderCatalogEntry,
) => AIProviderStrategy;

/**
 * providerId → factory registry next to PROVIDER_CATALOG. Only protocols
 * with dedicated construction register here; the generic OpenAI-compatible
 * ids share defaultProviderFactory below instead of re-listing it per row.
 */
export const PROVIDER_STRATEGY_FACTORIES = new Map<string, ProviderStrategyFactory>([
  [
    'gemini',
    (settings, _providerId, entry) =>
      new GeminiProvider(settings, entry.contentCharsKey ?? StorageKeys.GEMINI_CONTENT_CHARS),
  ],
  ['built-in-ai', (settings) => new BuiltInAiProvider(settings)],
]);

function defaultProviderFactory(settings: Settings, providerId: string, entry: ProviderCatalogEntry): AIProviderStrategy {
  return new GenericOpenAICompatibleProvider(settings, providerId, entry.contentCharsKey);
}

/**
 * Single production seam for strategy creation (PBI 2026-10-16-03).
 * RemoteAIService injects exactly this signature (defaulting to
 * {@link createProviderStrategy}); tests replace the function itself instead
 * of registering fake ids, so a missing catalog row throws
 * UnknownProviderError through the same path production uses.
 */
export type CreateProviderStrategyFn = typeof createProviderStrategy;

/** Register (or override) a protocol factory without touching creation code. */
export function registerProviderFactory(providerId: string, factory: ProviderStrategyFactory): void {
  PROVIDER_STRATEGY_FACTORIES.set(providerId, factory);
}

/** Remove a previously registered factory (restores default resolution).
 *
 * Decision (PBI 2026-10-14-05): kept PUBLIC as a test-only seam. Production
 * grep shows zero callers outside tests — only
 * provider-factory-registry.test.ts uses it to clean up after
 * registerProviderFactory overrides. Forcing tests to poke
 * PROVIDER_STRATEGY_FACTORIES directly would be worse, so the export stays;
 * production code must not call it.
 */
export function unregisterProviderFactory(providerId: string): void {
  PROVIDER_STRATEGY_FACTORIES.delete(providerId);
}

/**
 * Single seam for strategy creation — registry lookup, no providerId switch.
 * RemoteAIService and tests should use this instead of branching on providerId.
 *
 * Resolved catalog entry's contentCharsKey is handed to the provider so the
 * catalog is the SSOT for the truncation-limit key (PBI 2026-09-17-10).
 * Entries without the key (lm-studio/ollama) fall back inside the provider to
 * the legacy key, preserving current behavior. Unknown ids throw before the
 * registry is consulted, so they never mis-construct a generic provider.
 */
export function createProviderStrategy(providerId: string, settings: Settings): AIProviderStrategy {
  const entry = resolveCatalogEntry(providerId);
  const factory = PROVIDER_STRATEGY_FACTORIES.get(providerId) ?? defaultProviderFactory;
  return factory(settings, providerId, entry);
}

