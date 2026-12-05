# Design Specifications

This document outlines the critical design decisions and technical constraints for the Yasumaro Chrome extension. These rules are derived from production issues and security requirements to prevent regressions.

## 1. Security & Network Policies

### 1.1 Content Security Policy (CSP)
The `manifest.json` CSP must accommodate the following needs:
- **Notifications**: `connect-src` and `img-src` must include `data:` to allow inline data URLs for notification icons.
- **Favicons**: `connect-src` and `img-src` must include `chrome-extension:` to allow the use of the Chrome Favicon API.
- **API Access**: `connect-src` must explicitly allow `localhost` (for Obsidian REST API) and configured AI provider domains.

### 1.2 SSRF Protection
All network requests to external sources (e.g., uBlock filter imports) must be validated:
- **Tool**: Use `src/utils/fetch.js:fetchWithTimeout`.
- **Validation**: Use `validateUrlForFilterImport()` to block private network addresses and `localhost` (specifically for imports).
- **Exception**: Direct communication with Obsidian on `localhost` is allowed but must be handled via the designated `ObsidianClient`.

## 2. Communication Architecture

### 2.1 Message Passing Validation
To prevent unauthorized or unexpected message processing in the Service Worker:
- **Sender Distinction**: Distinguish between `Content Script` (untrusted web page) and `Popup` (trusted extension UI).
- **Type Whitelisting**: Only process message types defined in `VALID_MESSAGE_TYPES`.
- **Envelope policy** (`src/background/handlers/envelopePolicy.ts`): shape + version + migration-skip + sender special-cases live in one ordered `checkEnvelope()` pipeline with the policy sets in a single table. Trust + handler lookup stay in `MessageRouter.dispatch`; its strict-sender check deliberately remains after trust so untrusted senders keep reporting the trust error.
- **Origin Check**: Message types that affect system state based on the current page (e.g., `VALID_VISIT`) MUST verify that `sender.tab` is present to ensure they originate from a Content Script.

### 2.2 Service Worker Composition Root
Long-lived collaborators are wired in `createBackgroundServices()` so every message path observes the same shared references (one `SqliteClient`, one `RecordingPipeline`, …).

- **`compositionManifest.ts`**: a declarative `CompositionEntry[]` ― `{ key, factory(container), singleton, onReady?(container) }`. Adding a background dependency is one entry; there is no separate `register()` block, keys union, or subset-check type to keep in sync.
- **`ServiceContainer`** (`serviceContainer.ts`): a ~50-line string-keyed DI container. `createBackgroundServices` registers every manifest entry the container does not already have (so a test can `container.override(key, fake)` first), resolves them all, then runs each entry's `onReady` once.
- **`onReady`** is where cross-layer side effects live ― `setPendingWriteQueue` and `setSqliteHealthCheck` (utils→background boundary) are declared next to the entry they depend on, not scattered through the composition body.
- **`dashboardSqliteHandler`** is an internal wiring value: it is a container key and reaches `MessageRouterDeps`, but it is not a field on `BackgroundServicesComposition`. Consumers get the handler via `messageRouter.getHandler('DASHBOARD_SQLITE')`.

## 3. UI Implementation Standards

### 3.1 Favicon Retrieval
- **Standard**: Always use the Chrome Favicon API (`chrome-extension://_favicon/`) instead of relying on `tab.favIconUrl`.
- **Reasoning**: `tab.favIconUrl` is often unavailable or restricted by site CSPs, whereas the official API is more robust for Manifest V3.

### 3.2 Error Reporting
- **Standard**: Network errors must be detailed and user-friendly.
- **Implementation**: Catch fetch errors and map them to localized messages using `errorUtils.js`. Avoid exposing technical stacks or private URLs in error strings.

### 3.1 Diagnostics Panel (collect → Snapshot → render)

The diagnostics panel follows a strict one-seam structure:

- **Collect:** `DiagnosticsCollector.collect(): Promise<DiagnosticsSnapshot>` is the single
  entry point for all diagnostic data (storage usage, SQLite status with retry,
  deficiencies, built-in AI, Obsidian settings, per-provider AI settings, ext info,
  VFS divergence, debug mode, settings-load failure flag). Chrome dependencies are
  injected as adapters so tests use plain fakes.
- **Render:** `diagnosticsPanel.ts` renders sections purely from the snapshot and must
  not import `getSettings` or `chrome.storage`.
- **Actions:** `diagnosticsActions.ts` owns all button handlers, including the confirm
  dialogs for destructive operations (migrate / cleanup).
- **Persistence:** the `debugMode` flag is read/written only through
  `debugModeStore.getDebugMode()/setDebugMode()`.

## 4. Accessibility (A11y)

### 4.1 Focus Management
- **Modals**: Must implement focus trapping (preventing Tab from leaving the modal) and ESC-to-close. Restore focus to the triggering element upon closing.
- **Navigation**: Tabbed interfaces must support keyboard navigation (Arrow keys, Home/End, Enter/Space) as per ARIA patterns.

## 5. Data Management & Storage

### 5.1 Storage Keys Structure

All settings are managed via `StorageKeys` defined in `src/utils/storage/types.js`.
Settings access goes through the `SettingsRepository` deep module (`src/utils/storage/SettingsRepository.ts`):

- **Single source of defaults**: `DEFAULT_SETTINGS` in `src/utils/storage/defaults.ts` is the only source of fallback values.
- **No inline fallbacks**: Callers must not use `|| 'default'` after reading settings.
- **Delta writes**: `repo.set(key, value)` / `repo.setAll(partial)` write only the given keys; unspecified keys keep their stored values, re-read fresh under the write lock at save time. Do NOT pass a full cached snapshot ― its unrelated keys would revert concurrent writers' changes (the full-payload case is the settings import).
- **Partial reads**: use `repo.getMany([StorageKeys.X, StorageKeys.Y])`.
- **Full reads**: use `repo.getAll()` when loading an entire form.
- **Testability**: tests inject `InMemoryStorageAdapter` via `SettingsReader` (`Pick<SettingsRepository, 'getMany' | 'getAll'>`) so they do not depend on `chrome.storage` mocks.

Key groups:
- **Obsidian Configuration**: `OBSIDIAN_API_KEY`, `OBSIDIAN_PROTOCOL`, `OBSIDIAN_PORT`, `OBSIDIAN_DAILY_PATH`
- **AI Provider Configuration**: `GEMINI_API_KEY`, `GEMINI_MODEL`, `OPENAI_BASE_URL`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_2_*`
- **Visit Detection**: `MIN_VISIT_DURATION` (default: 5 seconds), `MIN_SCROLL_DEPTH` (default: 50%)
- **Domain Filtering**: `DOMAIN_WHITELIST`, `DOMAIN_BLACKLIST`, `DOMAIN_FILTER_MODE`
- **Privacy**: `PRIVACY_MODE`, `PII_CONFIRMATION_UI`, `PII_SANITIZE_LOGS`
- **uBlock Format**: `UBLOCK_RULES`, `UBLOCK_SOURCES`, `UBLOCK_FORMAT_ENABLED`, `SIMPLE_FORMAT_ENABLED`

### 5.1.1 Key placement: nested settings vs. top level

`migrateToSingleSettingsObject()` folds raw top-level keys into the `settings` blob and then deletes them, so a key's placement decides whether its owner can still see it. Classification is by **stored value**, never by name pattern ― `isMigratableStorageKey()` accepts a key only when it is a `StorageKeys` value *and* is absent from the explicit `TOP_LEVEL_ONLY_KEYS` allowlist in `settingsMigration.ts`.

Do not reintroduce substring tests such as `key.includes('_version')`. They classify by appearance, which both misclassifies settings whose name merely ends in `_version` (`gemini_api_version`, a dashboard-editable value) and says nothing about the CAS records (`settings_version`) they were meant to exclude ― those are already rejected because they are not `StorageKeys` values.

A key belongs on the allowlist when its owning module reads or writes it directly through `chrome.storage.local`, because migrating it deletes the only copy that owner can see. Current members (46 keys, grouped by owner; the SSOT is the `TOP_LEVEL_ONLY_KEYS` set in `settingsMigration.ts` and the `RAW_OWNED_KEYS` table in the audit pin, kept in lockstep):

| Owner | Keys |
|-----|-------|
| keyring in `storage/encryptionSession.ts` | `ENCRYPTION_SALT`, `ENCRYPTION_SECRET`, `HMAC_SECRET`, `MASTER_PASSWORD_SALT`, `MASTER_PASSWORD_HASH` ― re-encrypting or relocating strands the ciphertext |
| master-password auth metadata (`encryptionSession.ts`, `authGuard.ts`, `settingsMigration.ts`, `privacyConsent.ts`, `SettingsRepository.ts`) | `MASTER_PASSWORD_ENABLED`, `MASTER_PASSWORD_KDF_ITERATIONS`, `IS_LOCKED` (audit gap: folding them takes the anonymous path while the stored ciphertext is still master-KEK-encrypted), `MASTER_PASSWORD_PENDING_SALT`, `MASTER_PASSWORD_PENDING_HASH` (KEK-transition anchor a restart must find) |
| consent + Tranco version state (`storage/privacyConsent.ts`, `trustDb/trancoConsentManager.ts`) | `PRIVACY_CONSENT_VERSION`, `TRANCO_VERSION`, `PRIVACY_CONSENT`, `PRIVACY_CONSENT_DENIED_COUNT`, `PRIVACY_CONSENT_LAST_DENIAL_TIME` (one unit: record + ack version + denial counters), `CONTENT_STORAGE_ENABLED` |
| recording trigger manager | `RECORDING_TRIGGERS`, `SNAPSHOT_INTERVAL_MINUTES` |
| device-local trust database (`trustDb/TrustDbKernel.ts`) | `TRUST_DB` (persists it with its own `withOptimisticLock` on the raw key) |
| AI usage counters (`aiUsageTracker.ts`) | `AI_USAGE_MONTH`, `AI_USAGE_TOKENS_SENT`, `AI_USAGE_TOKENS_RECEIVED`, `AI_USAGE_REQUEST_COUNT`, `AI_RATE_LIMIT_WINDOW_START`, `AI_RATE_LIMIT_COUNT` (migration would look like "the month changed" and silently reset them) |
| SQLite engine migration state (`sqliteEngineHost.ts` and its worker modules) | `YASUMARO_MIGRATION_STATUS`, `YASUMARO_MIGRATION_PROGRESS`, `YASUMARO_MIGRATION_RETRY_COUNT`, `OPFS_FALLBACK_MODE`, `OPFS_MIGRATION_V2_DONE`, `OPFS_MIGRATION_V2_LAST_ATTEMPTED_AT`, `OPFS_MIGRATION_V2_COMPLETED_AT`, `OPFS_MIGRATION_V2_RECORD_COUNT`, `IDB_MIGRATION_V2_DONE`, `IDB_MIGRATION_BACKUP` |
| permission-ladder opt-in (`contentFetchGateway.ts`) | `ALLOW_ALL_URLS_OPT_IN` |
| last capture outcome (content script writes, dashboard collector reads) | `LAST_CAPTURE_OUTCOME` |
| recording pause deadline (`recordingPause.ts`) | `RECORDING_PAUSED_UNTIL` |
| navigation-trail opt-in (`navTrailConsent.ts`) | `NAV_TRAIL_CONSENT` |
| content-script domain-filter cache mirror (`domainFilterCache.ts`) | `DOMAIN_FILTER_CACHE`, `DOMAIN_FILTER_CACHE_TIMESTAMP`, `DOMAIN_FILTER_MODE` |
| derived allowlist mirror (`allowedUrlsSync.ts`) | `ALLOWED_URLS`, `ALLOWED_URLS_HASH` (no stored-copy reader today; the owner writes it raw, so the written copy stays in place) |
| dashboard history-panel sort (`sqliteHistoryModel.ts`) | `HISTORY_SORT_PREFERENCE` |
| cleansing feedback queue (`aiSummaryCleaner/feedbackQueue.ts`) | `CLEANSING_FEEDBACK_QUEUE` (the queue's lock persists at the same key) |

Adding a raw-owned key to `StorageKeys` without classifying it here deletes user state on the next migration. The audit is complete as of 2026-10-31: the scanner in `src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts` walks every non-test `.ts` file on each run and pins this table and the implementation allowlist in lockstep, so an unclassified raw-owned key fails the pin instead of deleting user state.

Write discipline is a separate decision from placement, and the same pin file now enforces it too: the `CONCURRENCY_TIERS` table in `raw-owned-keys-audit-pin.test.ts` (PBI 2026-12-05-10) is the single source of truth for which tier a key belongs to (`cas` = writes must join a `StorageTransaction`, `counter` = the approved `withCounterLock` exception, `session` = plain writes made safe by monotonic readers, `blob` = the settings blob is the only write seam, `plain` = no concurrent-writer hazard). Every key the scanner catches at a raw site needs an explicit row, a raw write to a `cas`/`blob` tier key fails the pin, and every `StorageKeys` member must be classified in exactly one of three places (an explicit row, the `DEFAULT_SETTINGS` blob default, or the pinned strictest-tier remainder) ― an undeclared key is treated as the strictest tier until a row declares it.

A small set of keys stays migratable even though something reads them raw, because the owner is the settings blob: `privacy_mode` and `pii_confirmation_ui` (legacy evidence queries only) and `cleansing_offscreen_enabled` (a delegation gate whose top-level read silently goes off after folding ― follow-up PBI candidate).

### 5.1.2 Settings migration state machine

`settings_migrated` holds `{ schemaVersion, stage }` (current `SETTINGS_MIGRATION_SCHEMA_VERSION = 2`) with `stage` in `pending` → `backed_up` → `legacy_removed` → `completed`. The migration is a **resumable sequence of storage writes, not one atomic operation**: a Service Worker can be torn down between any two of them, so completion is recorded last and only once no migratable raw key remains.

```
nested settings delta  →  verified backup  →  legacy key removal  →  completed
        (pending)              (backed_up)          (legacy_removed)
```

Invariants:

- **Backup before deletion.** `legacy_settings_backup_*` is written *and read back* before any raw key is removed, so `tryRestoreFromBackup()` never loses its restore source.
- **Resume reuses the verified backup.** A run that finds a backup already covering the remaining keys reuses it instead of stacking a duplicate; a run interrupted after a partial removal finishes the rest.
- **The blob wins on fill.** The merge only fills keys the blob lacks ― the blob is the only writer once migration has started. The one exception is the pre-removal race, where a raw key observed changing after the backup is the newest copy and overwrites.
- **Pre-removal race check.** Values (and the blob's CAS generation) are re-read immediately before the destructive step. On drift the run follows the latest values, refreshes the backup and retries, bounded by `MAX_REMOVE_ATTEMPTS`; exhausting the retries leaves the state short of `completed` so the next start retries.
- **Completion is version-compared, never truthiness.** `isSettingsMigrationComplete()` accepts only `stage === 'completed'` at the current schema version or newer. A partial stage is truthy, which is the defect the versioned record replaces.
- **The legacy boolean is unverified, not complete.** `true` predates the backup, so it proves nothing: the migration repairs it (blob first, gaps backfilled from raw or a valid backup) and rewrites it as a versioned record. `SettingsRepository` uses `isSettingsBlobAuthoritative()` instead, which accepts the boolean so existing installs keep reading their blob while the repair runs.
- **State lives in `chrome.storage.local` via `StoragePort`,** never in module state ― a Service Worker restart must not lose the stage.

### 5.2 URL History Limits
The limits below apply to the **saved-URL set** ― the duplicate-check cache in `chrome.storage.local` (keys `savedUrls` + `savedUrlsWithTimestamps`, updated in one `withAtomicKeys` transaction by `src/utils/storage/savedUrlRepository.ts`). This is a separate layer from the SQLite record store (OPFS/IDB, §5.4), which holds the browsing-log records themselves.

- **Maximum URLs**: `MAX_URL_SET_SIZE = 10,000` (`src/utils/urlEntry.ts`)
- **Warning Threshold**: `URL_WARNING_THRESHOLD = 8,000`
- **LRU eviction on write**: each save (`addSavedUrl` → `updateUrlTimestamp`) drops entries older than `URL_RETENTION_DAYS` (35 days), then keeps only the newest `MAX_URL_SET_SIZE` entries by timestamp. This layer never rejects a write.
- **Rejection at the duplicate gate**: a new recording is rejected when the set has reached the maximum. `checkDuplicateStep` delegates to `decideGate('duplicate', ...)` (`src/utils/recordingGateTable.ts`), which denies at `urlMapSize ≧ MAX_URL_SET_SIZE`; the step throws `URL_SET_LIMIT_EXCEEDED` (FATAL), so the failure surfaces as an error log, an error result, and a user notification.
- When approaching threshold (≧ 8,000), warning is logged

### 5.3 Cache Strategy
RecordingCache is implemented as `RecordingCacheInstance` ― a **facade composing 3 typed caches** (`src/background/cache/SettingsCache.ts` / `UrlCache.ts` / `PrivacyCache.ts`, each owning its TTL and `isStale()`), with injected `RecordingCacheStore` (no global state):
- **SettingsCache**: 30-second TTL (`SETTINGS_CACHE_TTL`) ― `SettingsCache` owns `get()` / `invalidate()` / `isStale()`, cache version tracking
- **UrlCache**: 60-second TTL (`URL_CACHE_TTL`) ― `UrlCache` owns `Map<string,number>` and `isStale()`
- **PrivacyCache**: 5-minute TTL (`PRIVACY_CACHE_TTL`) ― `PrivacyCache` owns `Map<string,PrivacyInfo>` and `getWithFallback()` (session fallback `privacyCache_<url>` with TTL eviction)
- **Cross-context invalidation**: `ensureStorageListener()` is owned once by the facade and broadcasts `invalidateSettingsCache()` on `chrome.storage.onChanged` (`settings` key), with `dispose()` for deregistration
- **Redaction**: `redactSettingsApiKeys` in `src/utils/storage/storagePort.ts` empties API-key fields before session persistence; cache modules are unaware of API-key redaction (VULN-014)
- Cache persists across Service Worker restarts via `SessionStoreRecordingCacheStore`; tests use `InMemoryRecordingCacheStore` for isolation

### 5.4 SQLite Secondary Store (OPFS + FTS5)
A local SQLite database acts as a **secondary store for browsing/search**, independent of the Obsidian integration. It runs in the offscreen document, which proxies operations to a Web Worker over `postMessage`. See [ADR-014](ADR/2026-06-17-opfs-fts5-coexistence.md).

- **Engine**: `@subframe7536/sqlite-wasm` (`OPFSCoopSyncVFS` + FTS5-enabled WASM, SQLite 3.53.0). `createSyncAccessHandle` requires a Worker context, so all OPFS SQLite work happens in the `src/offscreen/opfsWorker/` directory (dispatch, CRUD/search handlers, archive validation).
- **Persistence + full-text search coexist** in the same database (previously mutually exclusive with the old `wa-sqlite` npm builds).
- **3-tier fallback**: OPFS Worker → IndexedDB (`wa-sqlite` async, also FTS5-capable) → `chrome.storage.local`. Status is reported per active path via the `STATUS` message: base shape (`initialized` / `path` / `fallback` / `fts5`) plus migration extras (`opfsMigrationV2*` flags, `idbMigrationV2Done`, legacy-DB probes `opfsLegacyDbPath` / `idbLegacyDbName`). Extras are collected field-isolated by `src/offscreen/sqliteStatus.ts` (`collectMigrationExtras`, `allSettled`) ― a failing probe omits its field instead of discarding all extras; the legacy storage-location constants live in `sqliteMessages.ts` as the shared contract.
- **Full-text search**: FTS5 virtual table `browsing_logs_fts` (external content, synced by triggers) with the **`trigram` tokenizer** to support Japanese/CJK substring search. Queries shorter than 3 code points fall back to LIKE (trigram cannot match < 3 chars). User input is whitelisted and phrase-quoted (`sanitizeFtsTerm`) to prevent FTS5 operator injection.
- **Migration**: existing users' old `AccessHandlePoolVFS` database is migrated once (idempotent) into the new DB via `opfsMigrationV2.ts` (old `wa-sqlite` dependency is confined to `opfsMigrationV2Reader.ts`). Tracked by `StorageKeys.OPFS_MIGRATION_V2_DONE`.
- **Dashboard access**: the dashboard talks to the store via `DASHBOARD_SQLITE` messages (subtypes `query`/`search`/`status`/`import`/...). All read handlers wrap results as `{ success: true, rows, total }` so the dashboard service can distinguish success from failure.
- **Unified gateway ― hop split** (`src/background/sqlite/offscreenGateway.ts` + `src/messaging/dashboardGateway.ts`, facade `src/background/sqliteGateway.ts` re-exports the offscreen hop): both RPC hops share the single result vocabulary `SqliteResult<T>` but each hop has its own locality. `OffscreenGateway` (background → offscreen) exposes `query` / `mutate` / `maintain` / `status` via `ChromeOffscreenTransport`; `DashboardGateway` (dashboard → service worker) is the sole `DASHBOARD_SQLITE` sender ― it owns the `tokenExempt` confirm-token dance, `DASHBOARD_SQLITE_TIMEOUT=10000`, and the opt-in query/search retry (2 attempts, 1000ms, throw-or-`retriable`, never on decode failure). `TEST_AI` / `TEST_OBSIDIAN` sends live only in `src/dashboard/generalSettings/connectionTests.ts`. Sender placement is pinned by `dashboardSenderGuard.test.ts`. `SqliteClient` is a thin shim delegating to `OffscreenGateway` so error classification never drifts.
  - The Service Worker hop classifies transport failures with `categorizeError`.
  - The Dashboard hop passes failure-response reasons through **verbatim** (the Service Worker already classified them); it only runs `categorizeError` on its own transport-level exceptions.
- **Query plan ― single SSOT** (`src/offscreen/queryPlan.ts`): `buildQuerySpec` / `clampLimit` / `buildExtraWhereSql` / `matchesExtraWhere` / `QUERY_CAPS` (plain 1000 / FTS 100000) are the single source of truth for WHERE-clause generation and limit clamping. `IdbVfsBackend` and `opfsWorker/searchHandlers` consume them; `InMemoryTransport` now delegates to `matchesExtraWhere` and `sanitizeFtsTerm` instead of reimplementing, and uses `QUERY_CAPS` + `clampLimit` for limits. `ORDER BY` is string-aware (`localeCompare` for strings, numeric for numbers) so `InMemoryTransport` fidelity matches the real FTS ordering. Row shape is owned by `rowCodec.ts` (`BROWSING_LOG_COLUMNS_SQL` + `mapNamed` / `mapPositional`): both backends pass explicit column lists to `buildPlainListStatements` (the `columns` parameter is required), so a schema column reorder cannot silently break positional readers.
- **Request limits ― single registry** (`src/utils/limits.ts`): `MAX_IMPORT_ROWS` / `MAX_APPEND_IDS` / restore ceilings and the named audit-cap variants (`AUDIT_CAP_OPFS` / `AUDIT_CAP_IDB`) live in one dependency-free table; `validators.ts`, the dashboard-SQLite handlers, and dashboard pre-checks all import from it, so a limit cannot drift between hops.
- **Archive ops ― codec-carrying wire table** (`src/messaging/archiveWireTable.ts`): each archive op is one `ArchiveOpDescriptor` row carrying `messageType` / `workerType` / `noRetry` / request encoding / response decode / field projection. All hops derive from the row ― dashboard `callArchive`, service-worker `runArchive`, offscreen `ARCHIVE_DISPATCH`, and `OpfsWorkerBackend.proxyArchive` ― and `StorageBackend` archive result types derive from `DescriptorResponse<D>`. Adding an archive op is one table row plus its worker handler; compile-time asserts pin table ⇔ message union ⇔ dispatch ⇔ protocol.
- **Backend facets** (`src/offscreen/StorageBackend.ts`): the storage backend interface is split into `Queryable` (read) and `Mutable` (write) so callers import only the facet they need.
- **History panel lifecycle** (`src/dashboard/panels/asyncData/sqliteHistoryModel.ts` / `sqliteHistoryPanel.ts`): the `SqliteHistoryModel` interface exposes 21 methods; panel transitions go through exactly 2 ― `onNavigateIn(initParams?)` (filter branch → fallback check → persisted sort → initial fetch with retry) and `onNavigateOut()` (generation bump + persist flush + cache clear + selection clear). The Panel only stashes `initParams` in `init()` and decides *when* to call; the Model owns the order. Cache invalidation funnels through the internal `invalidateCache(reason)` helper (`unmount` / `fresh-load` / `mutation`).
- **Transport adapters** (`OffscreenTransport` interface): `ChromeOffscreenTransport` manages the real offscreen-document lifecycle in production; `InMemoryTransport` is a stateful in-memory store so `OffscreenGateway` can be exercised in tests via the shared `queryPlan` SSOT without an offscreen document or any `chrome.*` API.

### 5.5 Trust DB

Domain trust verification (used by the recording pipeline's trust step) is stored under `chrome.storage.local` key `trust_db:json` (canonical value `StorageKeys.TRUST_DB` in `src/utils/storage/types.ts`) and split into three deep modules plus a 2-seam facade:

- **`TrustDbKernel`** (`src/utils/trustDb/TrustDbKernel.ts`): owns the lifecycle ― `initialize` / `save` / `rebuildCaches`. The **only** place that reads `chrome.storage.local.get(STORAGE_KEY)` where `STORAGE_KEY = StorageKeys.TRUST_DB`. `save()` uses a single `withOptimisticLock` (no separate lock for the Bloom filter). Settings access (Tranco version/domains) goes through an injectable `settingsReader` port; the default delegates to `settingsRepository.getAll()` / `setAll()` (i.e. the `SettingsRepository` / `StoragePort` path with cache / encryption / migration), not a direct `chrome.storage.local.get('settings')` ― resolves circular #1 in [ADR 2026-08-20](ADR/2026-08-20-utils-layer-circular-dependency.md) without bypassing the repository seam.
- **`TrustPolicy`** (`src/utils/trustDb/TrustPolicy.ts`): the **readonly seam** ― `isDomainTrusted` / `isTrancoDomain` only, **storage-free** (`grep -rn "chrome.storage" src/utils/trustDb/TrustPolicy.ts` is 0). Hides `DomainVerifier` / `BloomFilterManager` / `TrancoManager` as private collaborators. Readonly callers (e.g. pipeline trust step) should import only this seam.
- **`TrustDbAdmin`** (`src/utils/trustDb/TrustDbAdmin.ts`): the **mutation seam** ― `addToWhitelist` / `addSensitiveDomain` / `updateTranco` / `save` / `repairDatabase` etc. Owns the persistence key via `export const TRUST_DB_STORAGE_KEY = StorageKeys.TRUST_DB` (re-exported from `StorageKeys`; Kernel consumes the same constant) and delegates to the Kernel, which persists through `StoragePort`/`withOptimisticLock`. Callers that mutate trust state (dashboard, whitelist updates) use this seam.
- **`ManagedCollections`** (`src/utils/trustDb/ManagedCollections.ts`): bundles the `userTlds` / `sensitive` / `whitelist` string lists behind one module. `ManagedStringList` remains the internal implementation; exposed to callers only through `TrustDbAdmin`.
- **`repairTrustDatabase`** (`src/utils/trustDb/trustDbRepair.ts`): a pure function that back-fills every missing field of a corrupted DB without in-place mutation.
- **Compatibility shim** (`src/utils/trustDb/trustDb.ts`): re-exports the 2-seam API (`getTrustPolicy()` / `getTrustDbAdmin()`) and keeps `getTrustDb()` for backward compatibility until all callers migrate. New code should not use the god object.

## 6. Domain Filtering Behavior

### 6.0 DomainFilter Deep Module (single seam)

All 4 gates that answer "is this URL allowed?" converge on one deep module `DomainFilter` (`src/utils/domainFilter/DomainFilter.ts`):

| Gate | Previous impl | Now |
|------|---------------|-----|
| Background live read | `domainUtils.isDomainAllowed` | `DomainFilter.isAllowed(url)` |
| Content-script 5-min TTL | `domainFilterCache` callback cache | `DomainFilterCacheAdapter.isAllowed(url)` |
| Dashboard textarea | `domainFilter.ts` textarea ⇔ storage | `DomainFilter.parse(text)` / `parseAndValidate(list)` |
| Content extractor callback | `loader` callback cache | `DomainFilter.isAllowedCached` |

- **Single wildcard engine**: `wildcardToRegex` (`src/utils/wildcardToRegex.ts`) is the only implementation with the `MAX_WILDCARDS_PER_PATTERN` ReDoS guard. `domainUtils.isValidDomain` and `matchesPattern`, `urlSkipper.matchesPattern`, and `storage/domainFilterCache.matchesWildcardPattern` all delegate to it (the latter two are deprecated wrappers).
- **Cache generation**: `DomainFilter.buildCacheDomains(settings)` / `cache(settings, now)` returns the correct domain list for `whitelist` / `blacklist` / `disabled` (blacklist now returns blocked domains instead of `[]`). `updateDomainFilterCache` delegates to `buildCacheDomains` so there is no second whitelist/blacklist branch.
- **Two adapters make the seam real**: `DomainFilter` (live `chrome.storage` read) and `DomainFilterCacheAdapter` (in-memory copy of the 5-min cache, fallback to live when stale). One adapter = hypothetical seam; two = real.
- **TTL as construction param**: `new DomainFilter({ ttlMs })` and `new DomainFilterCacheAdapter(filter, { ttlMs })`; `DEFAULT_DOMAIN_FILTER_TTL_MS = 5*60*1000`. Tests inject a short TTL to exercise the boundary without timer manipulation.
- **Dashboard seam**: the hidden `whitelistTextarea` / `blacklistTextarea` trick is hidden behind `DomainFilter`; the dashboard only calls `parse`/`parseAndValidate`, never `wildcardToRegex` directly.

### 6.1 Default Blacklist
The following domains are blocked by default and persist unless explicitly removed by the user:
- amazon.co.jp, amazon.com
- yahoo.co.jp, yahoo.com
- facebook.com
- twitter.com, x.com
- instagram.com
- youtube.com
- google.com, google.co.jp

### 6.2 Filter Modes
- **Disabled**: No domain filtering applied
- **Whitelist**: Only allowed domains are recorded
- **Blacklist**: Blacklisted domains are blocked (default mode)

### 6.3 Force Recording
The `force` parameter in `record()` overrides domain filtering, but a warning is logged.

## 7. Privacy Pipeline Architecture

### 7.1 Privacy Modes
- **masked_cloud** (default): PII masking → Cloud AI summarization
- **full_pipeline**: Local AI → PII masking → Cloud AI
- **local_only**: Local AI only (fails if unavailable)
- **cloud_only**: Cloud AI only (no PII masking)

### 7.1b Prompt Safety Seam
Prompt-injection policy for all five check sites (pipeline local-input / local-summary / cloud-summary, provider base, built-in client) lives in one ordered table (`src/utils/promptSafety.ts` `checkPromptSafety`). MEDIUM explicitly passes everywhere; verdict strings and log shapes are identical to the code it replaced. Compare levels against string literals (not the `DangerLevel` value import) so existing sanitizer-only module mocks keep working.

### 7.2 PII Confirmation UI
When enabled (`PII_CONFIRMATION_UI = true`):
- User must preview masked content before final confirmation
- Preview shows processed content with masked items count
- User can confirm or cancel before Cloud AI processing

### 7.3 Three-Layer Processing
- **L1: Local Summarization** (Optional): Uses Chrome Prompt API via offscreen document
- **L2: PII Masking** (Conditional): Regex-based PII detection and replacement
- **L3: Cloud Summarization** (Optional): External AI provider for final summary

### 7.4 Cost-Aware Cascade (PBI 2026-10-23-03)
Cascade order is cheapest-first and owned by one service:
- **Owner**: `FallbackAIService` (`src/background/ai/FallbackAIService.ts`). mode 'auto' tries local first and falls back to remote; 'local_only' pins local; 'full_pipeline'/'masked_cloud' pin remote.
- **Composition root**: `createAIService` (`src/background/ai/aiServiceFactory.ts`) wires the local slot to Built-in AI and the remote slot to the provider priority list (`AI_PROVIDER_PRIORITY_LIST`).
- **Budget cap**: `checkHardLimit` (`src/utils/aiUsageTracker.ts`) judges the monthly token cap; `getMonthlyUsage` is the display. Cap value 0 disables the cap.
- **Degraded send**: when the quota is exhausted, the blocked branch (`HttpProviderStrategy` `executeHttpSummaryFlow`) returns the reason text in `summary` plus the degraded opening slice in `degradedSummary` and `degraded: true`. `success` stays false so a degraded send never poses as a real remote summary (縮退時は縮退した旨を表示). `_processCloudResult` (`src/background/privacyPipeline.ts`) forwards `degradedSummary` into `PrivacyPipelineResult` only when the provider reported the fallback.
- **Degraded generator**: `degradedSummary` (`src/utils/degradedSummary.ts`, Layer 0) builds the title + opening slice with a short cap (`DEGRADED_SUMMARY_CHARS`) and a visible note (`DEGRADED_SUMMARY_NOTE`). Empty/NaN/negative inputs fail closed to the title-only form.

## 8. Concurrency & Mutex

### 8.1 Global Write Lock
All Obsidian write operations are serialized via global mutex:
- **Max Queue Size**: 50 concurrent requests (`MAX_QUEUE_SIZE`)
- **Mutex Timeout**: 30 seconds per lock acquisition (`MUTEX_TIMEOUT_MS`)
- Queue uses Map for O(1) operations
- Lock transfers to next queued task (no unlock/lock gap)

### 8.2 Mutex Error Handling
- Release method never throws exceptions
- On release error, lock is forced unlocked and error is logged
- Prevents deadlocks from exceptions in release pathway

### 8.3 Recording Pipeline

All recording paths go through **`RecordingOrchestrator`** (`src/background/pipeline/RecordingOrchestrator.js`) ― **3 distinct entry points** compiled at construction:

```
record(data: RecordingData, opts?: RecordOptions)            // normal: full 13 steps (previewOnly data/opts delegates to preview())
preview(data, opts)                                          // preview: short-circuits after privacy step (previewBreakpoint) via the same 13-step kernel with `previewOnly:true`
retryObsidianWrite(job: { title, url, summary, tags? })      // retry: 2-step subset `retrySteps` (formatMarkdown + saveObsidian) compiled at construction, no AI re-run
```

- The `RecordMode` union (`normal`/`preview`/`retryObsidian`), the `record(mode)` wrapper branch, `recordFull`, the private `retryObsidian`, and the `retryObsidianWriteOnly` alias were removed (PBI 2026-09-11-04) ― the 3 methods above are the entire public surface (pinned by `orchestrator-surface.test.ts`). The `previewOnly` data flag remains as the step-level breakpoint seam (read by `executeInternal` and `processPrivacyPipelineStep`).
- `opts.settings` bypasses `getSettingsWithCache`; the manual/preview record handlers pass their already-resolved settings this way so a concurrent cache refresh cannot race them.
- **Typed context** (`src/background/pipeline/contextBuilder.ts`): the canonical context is `StagedContext<S>` (brand type `ContextStage` = `initial`/`checked`/`privacy`/`extracted`/`formatted`) with `createInitialContext` / `createRetryContext` / `createStepDeps` / `createSaveSqliteParams`. The 7-way `RecordingContext` intersection in `types.ts` is superseded; `pickDefined` conditional spreads are replaced by explicit `if (x !== undefined)` builders so `exactOptionalPropertyTypes` is satisfied and out-of-order reads become type errors.
- **`RetryPolicy`** (`src/background/pipeline/retryPolicy.ts`): `isNetworkError` / `shouldEnqueueForOffline` (string heuristic including `'ai '`) is extracted from `StepExecutor` so the policy is unit-testable without network; `StepExecutor` is injected with `RetryPolicy` (default `defaultRetryPolicy`) and no longer owns the heuristic.
- The step list, `PipelineKernel`, and `StepExecutor` are private implementation. Callers only see the 3 entry points / `RecordingData` / `RecordingResult`.
- **`RecordingOutcome`** (`src/background/pipeline/recordingOutcome.ts`): the single outcome-policy seam ― `decideStepOutcome()` (catch path: PrivatePage / Duplicate / FATAL+RETRY mapping) and `finalizeSuccess()` (success path: non-fatal summary log, obsidian_sync recovery, save-success notice). Pending registration and user notices hide behind injectable `OutcomeNotifier` / `OutcomePendingWriter` adapters (production: chrome + storage; tests: in-memory fakes). `resultBuilder.ts` keeps pure shape construction only.
- Handler deps use the narrow `RecordingRunner` interface (`{ record }`), not the concrete class.

**Per-URL serialization** ― `record()` runs each URL's work inside `PerUrlMutexMap` (`src/background/pipeline/perUrlMutex.js`):
- Each map instance owns a `Map<string, Mutex>` (per-URL, `maxQueueSize: 5`, `timeoutMs: 60000`).
- The map entry is dropped only when its mutex is fully idle (no current lock, no queued waiters), so a URL with a pending concurrent recording keeps its entry.
- **One shared instance**: registered as a container singleton (`perUrlMutexMap`) and wired into the orchestrator's deps by `compositionManifest.ts`. An orchestrator constructed without it falls back to a private map, losing cross-instance serialization and re-opening the duplicate-entry race.

## 9. Obsidian REST API Integration

### 9.1 Connection Configuration
- **Default Protocol**: `https`
- **Default Port**: `27124`
- **Port Validation**: 1-65535, integer only
- **Required**: API key (Bearer token)

### 9.2 Daily Note Path Format
Uses placeholder substitution with `buildDailyNotePath()`:
- `YYYY`: 4-digit year
- `MM`: 2-digit month (01-12)
- `DD`: 2-digit day (01-31)
- `YYYY-MM-DD`: Full date string
- **Default Path**: `{YYYY}-{MM}-{DD}.md`
- **Default Folder**: `092.Daily`
- **Filename Template**: The optional `obsidian_daily_filename` setting overrides the note file name (`YYYY-MM-DD-Yasumaro` → `2026-06-29-Yasumaro.md`). Empty keeps the default `{YYYY}-{MM}-{DD}.md`; the `.md` suffix is appended by `resolveDailyNoteFilename()` (the only owner of extension logic) and never doubled. The field is single-segment: `/` and `\` are rejected at save time (`dailyFilename` form row) and at recording time, delegating to the same predicate (`getUnsafeFilenameReason`)
- **Validation**: The configured path is checked at save time (settings form row `dailyPath`, `dailyPathError`) and at recording time (`sanitizePathComponent`), both delegating to the same predicate (`getUnsafePathReason`). Dot segments (`.` / `..`, including percent-decoded forms such as `%2e%2e/%2f`), protocol schemes, and absolute paths are rejected. Imports are value-checked too: a payload carrying an unsafe daily-path/filename value is rejected (plaintext and encrypted export share the check), and the encrypted settings restore drops unsafe daily-path keys instead of importing them

### 9.3 Request Behavior
- **Timeout**: 15 seconds (`FETCH_TIMEOUT_MS`)
- **Read-Modify-Write**: Fetch existing content → insert into section → write back
- **Section Header**: `# 🌐 ブラウザ閲覧履歴` (`NoteSectionEditor.DEFAULT_SECTION_HEADER` in `src/background/noteSectionEditor.ts`). Content is inserted under the existing section when the note already contains the header; when it does not, a new section with that header is appended at the end of the note
- **404 Handling**: Empty string returned for non-existent notes

## 10. Content Extraction

### 10.1 Content Script Behavior
- **Source**: `src/content/extractor.ts`
- **Extraction Scope**: `document.body.innerText`
- **Length Limit**: Maximum 10,000 characters
- **Normalization**: Consecutive whitespace → single space
- **Trigger Conditions**:
  - Visit duration ≧ `MIN_VISIT_DURATION` (default: 5s)
  - Scroll depth ≧ `MIN_SCROLL_DEPTH` (default: 50%)
- **Frequency Check**: Every 1 second + on scroll events
- **Performance**: Stop periodic checking after conditions met

### 10.2 Content Format
Timestamp in Japanese locale (HH:MM format):
```markdown
- HH:MM [Page Title](URL)
  - AI要約: Summary text
```

### 10.3 Extractor Orchestration (`src/utils/contentExtractor/index.ts`)
- **Entries (2, both kept)**: `extractMainContentWithInfo` (ExtractResult + diagnostics;
  the only production entry via contentKernel → preparePageContent) and
  `extractMainContent` (thin string wrapper; production-unused, kept as the
  bench c1/c4 measurement surface).
- **Internal step**: `runCleanseAndExtract` owns clone → cleanse → pre-AI bytes →
  reason → AI step → dual payload → extract → fallback for both the candidate
  path and the body path. Path differences are input-element determination only
  (first candidate vs `document.body`, `candidateBytes` vs `pageBytes` source).
- **Reason helper**: `resolveCleanseReason(hard, keyword)` in `cleansedReason.ts`
  is the single copy of the cleansedReason ladder (candidate / body / diagnostic
  recount call it; `deriveCleansedReason` stays separate for AI count results).
- **Preserved asymmetries** (do not "fix" without a behavior-change PBI): the
  candidate path registers `originalContent` before cloning while the body path
  registers it after the AI step; sanitize/debug logs are candidate-only.
- **Badge notification**: `ExtractResult.cleansingExecuted` is set only in the
  actual-cleansing branches (the diagnostic recount never sets it), and
  `contentKernel.extractPageContent` sends `CONTENT_CLEANSING_EXECUTED` via the
  injected `MessageSender` seam when it is true ― `utils/` stays chrome-free
  and recount-only pages never fire the badge.

## 11. Local AI (Chrome Prompt API)

### 11.1 Offscreen Document Architecture
- **Purpose**: Access `window.ai` Prompt API (not available in Service Worker)
- **Document Path**: `src/offscreen/offscreen.html`
- **Reason**: `chrome.offscreen.Reason.WORKERS`

### 11.2 Session Management
- **System Prompt**: Japanese instructions for web summarization
- **Content Limit**: 10,000 characters per prompt
- **Message Timeout**: 30 seconds
- **Status Checks**: `readily`, `after-download`, `no`, `unsupported`
- **Session Reuse**: Session cached for multiple prompts

### 11.3 Cloud AI Provider Catalog

`ProviderCatalog` (`src/background/ai/providerCatalog.ts`) is the single seam for per-provider wiring. `resolve(id)` / `tryResolve(id)` return one entry describing a provider:

- `baseUrlKey` / `apiKeyKey` / `modelKey` ― the `StorageKeys` holding that provider's config
- `isLocal` ― whether the base URL is expected to be a localhost address
- `defaultModel`, `cspDomain`, `label`, `contentCharsKey`

The catalog is built from `PROVIDER_REGISTRY` (wiring data) augmented with `cspDomain` / `label` / `contentCharsKey`. Consumers derive from the catalog instead of hard-coded switches:

- `cspValidator` / `cspSettings` add a provider's base-URL origin from `baseUrlKey` + `isLocal`, and conditional-CSP origins from `cspDomain`.
- `DiagnosticsCollector` reads each provider's model / base URL / API key via the catalog entry's keys.
- `resolveMaxContentChars` (`providerSettingsResolver`) reads the typed `settings.providers[<id>]` bag, then the global `StorageKey`, then a default. Timeout and max-token budgets go through the same resolver.

HTTP provider response size and allowlist handling are SSOT-driven:

- `MAX_AI_HTTP_RESPONSE_BYTES` (`src/utils/limits.ts`) is the single response-size cap for both the summary flow and each provider's `testConnection` read; both are applied by `HttpProviderStrategy` (`readJsonCapped`). Providers import the constant; no local copies exist.
- `getAllowedUrlsForRequests()` (`HttpProviderStrategy`, protected) is the single path to `urlWhitelist.getAllowedUrls()` for provider request-time URL validation (testConnection). Note this is distinct from the summary-flow pre-flight allowlist built from the `providerAllowlist` neutral table.

## 12. uBlock Origin Format Support

### 12.1 Strict Conformance
The implementation MUST strictly conform to uBlock Origin filter format:
- Support list-style domain filtering (`||example.com^`)
- Exception domains (`@@||example.com^`)
- Multi-source import capability
- Source metadata tracking (import timestamp, rule count)

### 12.2 Format Toggle
- **uBlock Format**: Full uBlock-compatible domain filtering
- **Simple Format**: Plain domain list (fallback method)
- Both formats can be enabled/disabled independently

## 13. Private Page Confirmation

### 13.1 Purpose
The Private Page Confirmation feature allows users to review and manage pages that were marked as private before saving. This prevents accidental saving of sensitive content while giving users control over what gets recorded.

### 13.2 Pending Pages Storage
- **Storage Key**: `pendingPages`
- **Structure**: Array of `PendingPage` objects
- **Data Fields**:
  - `url`: Page URL (required)
  - `title`: Page title (required)
  - `timestamp`: Detection timestamp (required)
  - `reason`: Detection reason - `cache-control`, `set-cookie`, or `authorization` (required)
  - `headerValue`: Header value that triggered detection (optional)
  - `expiry`: Expiration timestamp - 24 hours after detection (required)
- **Operations**:
  - `addPendingPage(page)`: Add page to pending list (deduplicates by URL)
  - `getPendingPages()`: Retrieve all non-expired pending pages
  - `removePendingPages(urls)`: Remove pages with matching URLs
  - `clearExpiredPages()`: Remove all expired pages (manual trigger)
- **Lib Module**: `src/utils/pendingStorage.ts`

### 13.3 Recording Data Extension
- **RecordingData interface**:
  - `requireConfirmation?`: Boolean flag to indicate confirmation is required (manual save)
  - `headerValue?`: Header value that triggered detection
- **RecordingResult interface**:
  - `confirmationRequired?`: Boolean flag indicating if user confirmation was required

### 13.4 Recording Behavior
- **Manual Save** (`requireConfirmation: true`):
  - Private page detected → Save to pending storage → Return `confirmationRequired: true`
  - Popup shows confirmation dialog with options
  - User can: Cancel, Save once, Save with domain whitelist, Save with path whitelist

- **Auto Recording** (`requireConfirmation: false` or undefined):
  - Private page detected → Save to pending storage → Return `PRIVATE_PAGE_DETECTED` error
  - No immediate user interaction required
  - User can review and batch-process pending pages from popup UI

### 13.5 Whitelist Addition
Users can add domains/paths to the whitelist from the confirmation dialog:
- **Source**: Confirmation dialog provides whitelist options
- **Pattern Support**:
  - Domain whitelist: Simple domain names or wildcard patterns (e.g., `*.example.com`)
  - Path whitelist: All whitelist consumers match hostnames only; a path add
    normalizes to the URL's hostname through the popup `whitelistWriter` seam
    (popup writes validate via `DomainFilter.parseAndValidate` before storage).
    Path-level matching is not implemented (PBI 2026-09-12-05)
- **PII Masking**: Always applied even for whitelisted domains
- **Privacy Bypass**: Whitelisted domains skip private page detection warning

### 13.6 UI Components
- **Confirmation Dialog**:
  - Shows privacy warning message with URL and header value
  - Options: Cancel, Save once, Save with domain whitelist, Save with path whitelist
  - Located in `src/popup/main.ts`

- **Pending Pages Panel**:
  - Located in `src/popup/popup.html` (#pending-section)
  - Shows list of pages with URLs, titles, and detection reasons
  - Batch actions: Save all, Save selected, Save with whitelist, Discard
  - Auto-excludes expired pages (24-hour TTL)

### 13.7 Security Considerations
- **Header Value Truncation**: Header values are truncated to 1024 characters to prevent storage abuse
- **24-Hour Expiry**: Pending pages automatically expire after 24 hours to prevent stale data accumulation
- **HTML Escaping**: Popup UI properly escapes user-provided content (URL, title, header value)
- **Whitelist Validation**: Domain patterns are validated before adding to whitelist

## 14. Message Passing Protocol

### 14.1 Valid Message Types (`VALID_MESSAGE_TYPES`)
- `VALID_VISIT`: Content Script → Service Worker (automatic visit recording)
- `GET_CONTENT`: Popup ⇔ Content Script (manual content fetch)
- `FETCH_URL`: Popup → Service Worker (CORS bypass fetch)
- `MANUAL_RECORD`: Popup → Service Worker (manual record)
- `PREVIEW_RECORD`: Popup → Service Worker (preview with PII masking)
- `SAVE_RECORD`: Popup → Service Worker (save confirmed preview)

### 14.2 Message Payload Structure
```javascript
{
  type: string,           // Must be in VALID_MESSAGE_TYPES
  payload: {              // Required object
    // type-specific fields
  },
  target?: string         // Optional: 'offscreen' for offscreen messages
}
```

---
**Document scope** ― the role of this document is to prevent regressions of rules, decisions, and constraints (規則・決まり・制約の防止). It is deliberately not a feature inventory: README.md and CHANGELOG.md are the source of truth for what the product does, so this document never enumerates features. When a feature changes, update README.md / CHANGELOG.md, and touch this document only when a rule, decision, or constraint changed with it.

**Version-reference policy** ― keep a version reference only where a rule depends on it. Write one when a rule change depends on a specific release; do not bump version numbers per release. Review version-dependent references (including the CHANGELOG reference below) whenever the release they describe changes.

*Refer to [CHANGELOG.md](../CHANGELOG.md) for the version history (current release: v6.9.64).*
