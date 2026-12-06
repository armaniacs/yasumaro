/**
 * DiagnosticsCollector — deep module hiding the 11 diagnostic queries
 *
 * 681-line diagnosticsPanel.ts previously did 11 separate
 * querySelector → makeStatRow → error handling blocks inline.
 * Adding a diagnostic meant copy-pasting the 6-line pattern.
 *
 * This module collapses the gathering behind one seam: collect() → Snapshot.
 * The panel becomes a thin renderer over the snapshot. Chrome dependencies
 * are injected as adapters (local-substitutable), so tests use InMemory fakes.
 *
 * Seam is local-substitutable: chrome.storage / getSqliteStatus have
 * in-memory stand-ins for tests. Two adapters justify the seam.
 */

import { StorageKeys, type Settings, type StorageKey } from '../../../utils/storage/types.js';
import { settingsRepository, type SettingsRepository } from '../../../utils/storage/SettingsRepository.js';
import { getSqliteStatus, getLogCount } from '../../dashboardSqliteService.js';
import { diagnoseDeficiencies, type DiagnosticInput } from '../../diagnoseDeficiencies.js';
import { checkBuiltInAiAvailability, type BuiltInAiDiagnosticsResult } from '../../builtInAiDiagnosticsService.js';
import { detectOpfsCapabilities, probeOpfsGlobals, selectVfsStrategy, type VfsStrategy } from '../../../utils/vfsCapabilities.js';

import { pickDefined } from '../../../utils/objectUtils.js';
import { withRuntimeTimeout } from '../../../messaging/withRuntimeTimeout.js';
import { retryWithExponentialBackoff } from '../../utils/retry.js';
import { getDebugMode } from './debugModeStore.js';
import { isOpfsWorkerStatus } from './opfsWorkerStatus.js';
import type { EncryptedData } from '../../../utils/crypto/types.js';
import { ProviderCatalog, getRegistryEntry } from '../../../utils/storage/providerCatalogData.js';
import { readLastCaptureOutcome, type LastCaptureOutcome } from '../../../utils/captureOutcome.js';

/**
 * Default VFS strategy probe for the dashboard page. The offscreen document
 * keeps its own live wrapper (src/offscreen/opfsCapabilities.ts); importing it
 * here would be a dashboard → offscreen runtime edge, so the dashboard reads
 * the same ambient globals through the shared pure core and reaches the same
 * answer.
 */
function detectDashboardVfsStrategy(): { strategy: VfsStrategy } {
  return { strategy: selectVfsStrategy(detectOpfsCapabilities(probeOpfsGlobals(globalThis))) };
}

function stringOrEmpty(value: string | EncryptedData | undefined): string {
  return typeof value === 'string' ? value : '';
}

/** Settings as this collector reads them: the projection getMany returns. */
type SettingsProjection = Pick<Settings, StorageKey>;

/**
 * A loaded settings projection, or null when the load failed (the defaults
 * table stands in, and `settingsLoadFailed` says so). Stated as a union so the
 * failure path is visible in the type instead of being forged away with a cast.
 */
type SettingsLoad = SettingsProjection | null;

/** Sentinel for a log count the service worker could not supply. */
const LOG_COUNT_UNAVAILABLE = 'unavailable';

/**
 * A log count, or the sentinel when getLogCount failed. `ServiceResult` has no
 * `success` field, so the value is read where it exists rather than inferred
 * from a discriminant.
 */
type LogCountValue = number | typeof LOG_COUNT_UNAVAILABLE;

export interface ProviderDetail {
  provider: string;
  model: string | undefined;
  label: string;
  baseUrl?: string;
  apiKey?: string;
}

export interface DiagnosticsSnapshot {
  storage: { bytesUsedKb: string; savedUrls: string };
  sqlite: {
    initialized: boolean;
    path: string;
    fallback: boolean;
    fts5: boolean;
    compileOptions?: string[];
    compileOptionsSource?: 'opfs-worker' | 'idb' | 'fallback';
    initError?: string;
    opfsMigrationV2Done?: boolean;
    opfsMigrationV2LastAttemptedAt?: string | null;
    opfsMigrationV2CompletedAt?: string | null;
    opfsMigrationV2RecordCount?: number | null;
    idbMigrationV2Done?: boolean;
    opfsLegacyDbPath?: string | null;
    idbLegacyDbName?: string | null;
  } | null;
  deficiencies: ReturnType<typeof diagnoseDeficiencies>;
  builtInAi: BuiltInAiDiagnosticsResult | null;
  obsidian: { protocol: string; port: string; apiKey: string; dailyPath: string; /** PBI 2026-12-03-02: optional so stored pre-filename snapshots keep compiling. */ dailyFilename?: string };
  aiProviders: Array<{ provider: string; model: string | undefined; label: string }>;
  aiProviderDetails: ProviderDetail[];
  extInfo: { version: string; name: string };
  divergence: { dashboardDetectsOpfs: boolean; offscreenUsesFallback: boolean };
  settingsLoadFailed: boolean;
  debugMode: boolean;
  /**
   * PBI 2026-10-22-06 slice 2 (diag wiring): the last settled capture
   * outcome the content script persisted (code + timestamp, no page text).
   * Null — or absent on snapshots built before this field existed — when
   * nothing was recorded yet or the stored shape is foreign. The panel
   * renders "not recorded yet" either way, so older snapshot literals keep
   * compiling and stored shapes stay forward-compatible.
   */
  lastCapture?: LastCaptureOutcome | null;
}

export interface DiagnosticsCollectorDeps {
  getMany?: SettingsRepository['getMany'];
  getSqliteStatus?: typeof getSqliteStatus;
  getLogCount?: typeof getLogCount;
  checkBuiltInAiAvailability?: typeof checkBuiltInAiAvailability;
  getStorageBytesInUse?: () => Promise<number>;
  getDebugMode?: () => Promise<boolean>;
  getManifest?: () => { version: string; name: string };
  detectVfsStrategy?: () => { strategy: string };
  /**
   * PBI 2026-10-22-06 slice 2: last-capture reader seam. Defaults to the
   * storage-backed read; tests inject a fixed outcome.
   */
  readLastCaptureOutcome?: () => Promise<LastCaptureOutcome | null>;
  /**
   * Bounds checkBuiltInAiAvailability. The probe fans out to
   * LanguageModel.availability(), which has no timeout of its own — in a
   * browser where the on-device service is stuck (observed in Edge
   * 2026-10-04: the whole snapshot wedged past the 15s report bound),
   * that await never settles and the snapshot never completes. A timeout
   * degrades the probe to "unknown" (builtInAi null), the same shape a
   * probe failure already produces. Injectable so tests drive it with a
   * fake clock instead of waiting in real time.
   */
  builtInAiTimeoutMs?: number;
}

/**
 * The on-device availability check is a best-effort probe, not the data the
 * snapshot exists for — it must never be the reason a snapshot takes longer
 * than a few seconds. Well inside the report button's own 15s collection
 * bound so a stuck on-device service still leaves a usable snapshot.
 */
const DEFAULT_BUILT_IN_AI_TIMEOUT_MS = 5_000;

/**
 * Deep collector: one seam, one place to test.
 * All 11 queries are inside, callers get a typed snapshot.
 */
export class DiagnosticsCollector {
  constructor(private deps: DiagnosticsCollectorDeps = {}) {}

  async collect(): Promise<DiagnosticsSnapshot> {
    const getManyFn = this.deps.getMany ?? settingsRepository.getMany.bind(settingsRepository);    const getSqliteStatusFn = this.deps.getSqliteStatus
      ?? (async () =>
        retryWithExponentialBackoff(() => getSqliteStatus(), { label: 'diagSqliteStatus', maxAttempts: 4 })
      );
    const getLogCountFn = this.deps.getLogCount ?? getLogCount;
    const checkBuiltInAiFn = this.deps.checkBuiltInAiAvailability ?? checkBuiltInAiAvailability;
    const getBytesInUse = this.deps.getStorageBytesInUse ?? (() => chrome.storage.local.getBytesInUse(null));
    const getDebugModeFn = this.deps.getDebugMode ?? getDebugMode;
    // Fallback keeps collect() from rejecting in non-extension test environments
    // where chrome.runtime is undefined; production always has a manifest.
    const getManifestFn = this.deps.getManifest ?? (() => {
      try { return chrome.runtime.getManifest(); } catch { return { version: 'unknown', name: 'unknown' }; }
    });
    const detectVfsStrategyFn = this.deps.detectVfsStrategy ?? detectDashboardVfsStrategy;
    const readLastCaptureOutcomeFn = this.deps.readLastCaptureOutcome ?? readLastCaptureOutcome;
    const builtInAiTimeoutMs = this.deps.builtInAiTimeoutMs ?? DEFAULT_BUILT_IN_AI_TIMEOUT_MS;
    let settingsLoadFailed = false;

    // All settings keys needed by this collector — single getMany call.
    // Per-provider keys are derived from the catalog so a new provider needs
    // no edit here.
    const providerKeys = [...ProviderCatalog.all.values()]
      .flatMap((e) => [e.baseUrlKey, e.apiKeyKey, e.modelKey].filter((k): k is string => !!k)) as StorageKey[];
    const settingsKeys: readonly StorageKey[] = [
      StorageKeys.OBSIDIAN_PROTOCOL, StorageKeys.OBSIDIAN_PORT,
      StorageKeys.OBSIDIAN_API_KEY, StorageKeys.OBSIDIAN_DAILY_PATH,
      StorageKeys.AI_PROVIDER_PRIORITY_LIST, StorageKeys.AI_PROVIDER,
      ...new Set(providerKeys),
    ];

    // Parallel gathering — faster than sequential awaits in the old panel
    const [loadedSettings, sqliteStatus, logCount, builtInAiResult, bytesUsed, debugMode, lastCapture] = await Promise.all([
      getManyFn(settingsKeys).catch((): SettingsLoad | null => {
        settingsLoadFailed = true;
        return null;
      }),
      getSqliteStatusFn().catch(() => null),
      getLogCountFn()
        .then((result): LogCountValue => ('data' in result ? result.data : LOG_COUNT_UNAVAILABLE))
        .catch((): LogCountValue => LOG_COUNT_UNAVAILABLE),
      withRuntimeTimeout(
        checkBuiltInAiFn(),
        builtInAiTimeoutMs,
        new Error('built-in AI availability check timed out'),
      ).catch(() => null),
      getBytesInUse().catch(() => 0),
      getDebugModeFn().catch(() => false),
      readLastCaptureOutcomeFn().catch(() => null),
    ]);

    // The defaults table is a DeepReadonly<Settings> of the same shape as the
    // projection getMany returns, so the union needs no cast. Imported only on
    // the failure path: a successful load must not pay for the module.
    const settings: SettingsProjection = loadedSettings
      ?? (await import('../../../utils/storage/defaults.js')).DEFAULT_SETTINGS;

    const protocol = settings[StorageKeys.OBSIDIAN_PROTOCOL] ?? 'https';
    const port = settings[StorageKeys.OBSIDIAN_PORT] ?? '27124';
    const apiKey = stringOrEmpty(settings[StorageKeys.OBSIDIAN_API_KEY]);
    const dailyPath = settings[StorageKeys.OBSIDIAN_DAILY_PATH] ?? '';
    const dailyFilename = settings[StorageKeys.OBSIDIAN_DAILY_FILENAME] ?? '';

    const bytesUsedKb = (bytesUsed / 1024).toFixed(1);
    const savedUrls = logCount === LOG_COUNT_UNAVAILABLE ? 'Unavailable' : String(logCount);

    // Deficiency diagnosis needs sqliteStatus
    let deficiencies: DiagnosticsSnapshot['deficiencies'] = [];
    if (sqliteStatus) {
      const isOpfsWorker = isOpfsWorkerStatus(sqliteStatus);
      const offscreenStrategy: DiagnosticInput['vfsStrategy'] = sqliteStatus.fallback
        ? 'fallback'
        : isOpfsWorker ? 'opfs-sync-worker' : 'idb';
      const diagInput: DiagnosticInput = {
        opfsDirectory: isOpfsWorker,
        syncAccessHandle: isOpfsWorker,
        worker: isOpfsWorker,
        initialized: sqliteStatus.initialized,
        fallback: sqliteStatus.fallback,
        fts5: sqliteStatus.fts5,
        vfsStrategy: offscreenStrategy,
        ...pickDefined({ initError: sqliteStatus.initError }),
      };
      deficiencies = diagnoseDeficiencies(diagInput);
    }

    // AI providers — Catalog-driven (no per-provider switch)
    const priorityList = settings[StorageKeys.AI_PROVIDER_PRIORITY_LIST] ?? [];
    const legacyProvider = settings[StorageKeys.AI_PROVIDER] ?? 'gemini';
    const slots = priorityList.length > 0 ? priorityList : [{ provider: legacyProvider }];
    const aiProviders = slots.map((slot: { provider: string; model?: string }) => {
      const entry = getRegistryEntry(slot.provider);
      return {
        provider: slot.provider,
        model: slot.model,
        label: entry?.label ?? slot.provider,
      };
    });

    // Per-provider detailed settings (baseUrl, apiKey) for panel rendering — Catalog-driven
    const aiProviderDetails: ProviderDetail[] = slots.map((slot: { provider: string; model?: string }) => {
      const entry = getRegistryEntry(slot.provider);
      const base: ProviderDetail = {
        provider: slot.provider,
        model: slot.model,
        label: entry?.label ?? slot.provider,
      };
      if (!entry) return base;
      const settingsBag = settings as Partial<Record<string, unknown>>;
      if (entry.modelKey) {
        const v = settingsBag[entry.modelKey] as string | undefined;
        base.model = v ?? slot.model ?? entry.defaultModel;
      }
      if (entry.baseUrlKey) {
        const v = settingsBag[entry.baseUrlKey] as string | undefined;
        base.baseUrl = v ?? '';
      }
      if (entry.apiKeyKey) {
        const v = settingsBag[entry.apiKeyKey] as string | EncryptedData | undefined;
        base.apiKey = stringOrEmpty(v);
      }
      return base;
    });

    // Divergence check (dashboard vs offscreen)
    let dashboardDetectsOpfs = false;
    try {
      const { strategy } = detectVfsStrategyFn();
      dashboardDetectsOpfs = strategy !== 'fallback';
    } catch { /* the VFS probe may fail in contexts without the OPFS globals */ }
    const offscreenUsesFallback = sqliteStatus?.fallback ?? false;

    return {
      storage: { bytesUsedKb, savedUrls },
      sqlite: sqliteStatus,
      deficiencies,
      builtInAi: builtInAiResult,
      obsidian: { protocol, port, apiKey, dailyPath, dailyFilename },
      aiProviders,
      aiProviderDetails,
      extInfo: getManifestFn(),
      divergence: { dashboardDetectsOpfs, offscreenUsesFallback },
      settingsLoadFailed,
      debugMode,
      lastCapture,
    };
  }
}

export const diagnosticsCollector = new DiagnosticsCollector();
