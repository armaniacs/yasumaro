# Architecture Map

> Component layout and feature-location map for the extension. Referenced from [AGENTS.md](../AGENTS.md). Deep design decisions live in [DESIGN_SPECIFICATIONS.md](DESIGN_SPECIFICATIONS.md) and [ADR/](ADR/).

## Component Tree

```
Service Worker (entrypoints/background/ + src/background/)
  ├── index.ts → WXT entrypoint
  ├── service-worker.ts → composition root: createBackgroundServices() + MessageRouter dispatch (19 handler types)
  ├── MessageRouter → single dispatch table, trust derivation per route
  ├── ObsidianClient → Obsidian Local REST API
  ├── AIService family → AI providers (AIProviderStrategy base + HttpProviderStrategy templates + per-provider strategies)
  ├── localAiClient → Local AI provider (Ollama, etc.)
  ├── sessionAlarmsManager → Session timeout management (scheduling/ shim over SessionAlarmService)
  ├── Mutex / ServiceWorkerContext → Concurrency management
  ├── pipeline/ → Recording gate table, RecordingOrchestrator, recovery-claim
  ├── recording/ → Recording admission / cache / pause / validator (PBI 2026-11-28-03)
  ├── scheduling/ → Session alarms, session store, digest batch, session reminders, daily purge (PBI 2026-11-28-03)
  ├── queue/ → Persistent retry queue, pending queues, offline queues, payload (PBI 2026-11-28-03)
  └── recordingLogic / RecordingOrchestrator → Core recording orchestration

Popup UI (entrypoints/popup/ + src/popup/)
  ├── index.html / main.ts → WXT entrypoints
  ├── navigation.ts → Tab management
  ├── domainFilter.ts → Domain filter settings
  ├── main.ts → Core popup logic
  ├── ublockImport/ → uBlock filter import functionality
  ├── settings/ → Settings management
  └── utils/ → Shared utilities (focusTrap, i18n, etc.)

Dashboard / Options (entrypoints/options/ + src/dashboard/)
  ├── index.html → Settings configuration interface (WXT entrypoint)
  ├── main.ts → Dashboard entrypoint
  └── src/dashboard/ → Dashboard logic modules

Offscreen (entrypoints/offscreen.html + src/offscreen/)
  ├── offscreen.html → WXT entrypoint
  └── src/offscreen/offscreen.ts → DOM operations requiring offscreen document

Content Scripts (entrypoints/content/ + src/content/)
  ├── index.ts → WXT content script entrypoint
  ├── loader.ts → Injection orchestrator (dynamic import of content-extractor)
  ├── extractor.ts → Module singletons (pageState + kernel) + thin facade; driven by entrypoints/content-extractor.ts
  ├── contentKernel.ts → Visit pipeline core (IdleScheduler, lifecycle listeners)
  ├── deadlineTimer.ts → One-shot visit deadline (injected Scheduler)
  ├── throttle.ts → rAF throttling
  ├── getContentHandler.ts → GET_CONTENT handler (deps-injected, chrome-free unit testable)
  └── selectionCapture.ts → GET_SELECTION handler (PBI 2026-10-31-03; raw selection travels verbatim, normalization is consumer-side)

CLI (cli/)
  ├── main.rs → Entry point only (mod declarations + real_main)
  ├── cli.rs → clap argument definitions + Env
  ├── commands.rs → run_* subcommand implementations + shared helpers
  ├── db.rs → Read-only SQLite open (WAL side-file cleanup, Windows file:/// URI fallback)
  ├── queries.rs → Query builders (search/list/show/stats) + FTS term sanitization
  └── config.rs / params.rs / output.rs / copy.rs / repl.rs → Config / option parsing / output / clipboard / REPL
```

## Data Flow

```mermaid
flowchart LR
    User([User / Browser])
    CS[Content Script]
    SW[Service Worker]
    Popup[Popup UI]
    Dashboard[Dashboard]
    Offscreen[Offscreen Document]
    SQLite[(Local SQLite<br/>OPFS / IDB)]
    Obsidian[Obsidian Local REST API]
    AI[AI Provider APIs]

    User -->|browse| CS
    CS -->|page info| SW
    SW -->|record / query| Offscreen
    Offscreen -->|persist| SQLite
    SW -->|append| Obsidian
    SW -->|summarize| AI
    SW -->|built-in AI| Offscreen
    User -->|configure| Popup
    Popup -->|open| Dashboard
    Dashboard -->|query / settings| SW
```

The Obsidian append and its conflict handling are described in [OBSIDIAN_APPEND.md](OBSIDIAN_APPEND.md).

## Shared Modules Quick Index

| Module | Location | Role |
|--------|----------|------|
| SQLite query plan SSOT | `src/offscreen/queryPlan.ts` | Read policy / caps / brand shared by OPFS / IDB / fallback. Statement builders live in `src/offscreen/sqliteQueryBuilder.ts`; parity predicates in `src/offscreen/queryParityPredicate.ts`; purge execution in `src/offscreen/purgeRunner.ts` |
| SQLite read policy (QueryPlanner) | `src/offscreen/queryPlanner.ts` | Single read seam: wire payload → StorageQuery (normalize → clamp → FTS truncate). Internals: queryNormalize / queryPlan / sqliteQueryBuilder / rowCodec; adjacent: recordsRepo (execution), browsingLogCodec (write encode) |
| SQLite STATUS enrichment | `src/offscreen/sqliteStatus.ts` | Migration extras collection (field-isolated allSettled) + legacy-DB probes |
| Archive wire descriptors | `src/messaging/archiveWireTable.ts` | Codec-carrying descriptor rows for archive ops (single projection source) |
| Message-type runtime registry | `src/messaging/messageTypeRegistry.ts` | Runtime message-type constants (VALID_MESSAGE_TYPES / NO_PAYLOAD_TYPES / CONTENT_SCRIPT_ALLOWED_TYPES / AI_TEST_PROGRESS_MESSAGE_TYPE); background/messageTypes.ts re-exports them |
| Dashboard SQLite wire contract | `src/messaging/dashboardSqliteProtocol.ts` | DASHBOARD_SQLITE subtype payload/response union + MODAL_REQUIRED_SUBTYPES |
| Archive staging seam | `src/offscreen/archiveStaging.ts` | 14 archive ops behind ArchiveStaging (OPFS backend only); dispatch fails closed via supportsArchive/narrowing |
| Popup content fetch | `src/popup/contentFetchGateway.ts` | Single seam for "popup asks a tab for content" (timeout + permission ladder). GET_SELECTION ask rides the same seam (PBI 2026-10-31-03, passive null contract) |
| Cleansing badge policy | `src/utils/cleansingBadge.ts` | reason → badge text table + counts → reason derivation (Layer 0) |
| Settings repository | `src/utils/storage/SettingsRepository.ts` | Settings blob read/write SSOT (flat scattered keys are legacy) |
| AI provider catalog SSOT | `src/background/ai/providerCatalog.ts` (+ `src/utils/aiLimits.ts`, wxt.config.ts manifest fn) | Catalog id is the single key: token caps, CSP connect-src, host_permissions, and Gist egress declarations all derive from it. The triangle pin (`src/__tests__/providerTrianglePin.test.ts`) fails on drift (PBI 2026-10-22-01) |

## Where to Add New Features

| Feature Type | Location | Notes |
|--------------|----------|-------|
| UI features | `src/popup/` (HTML/CSS/TS) | Follow accessibility patterns (see ACCESSIBILITY.md) |
| Dashboard settings | `src/dashboard/` (HTML/CSS/TS) | Settings management interface |
| uBlock Import | `src/popup/ublockImport/` | Filter list import functionality |
| Background processing | `src/background/` service-worker.ts | Use modular client classes |
| Local AI Integration | `src/background/ai/LocalAIService.ts`, `src/background/builtInAIClient.ts` | Built-in AI (Chrome Gemini Nano / Edge Phi-mini); Ollama/LM Studio go through `src/background/ai/providers/OpenAIProvider.ts` |
| Page interaction | `src/content/` extractor.ts | Consider CSP restrictions |
| Storage | `src/utils/storage/` (SettingsRepository + SettingsKeys) | Settings blob read/write SSOT ― `src/utils/storage.ts` is a retired re-export shim |
| API Key Encryption | `src/utils/crypto/` | PBKDF2 + AES-GCM encryption |
| PII Masking | `src/utils/piiSanitizer.ts` | Privacy-preserving data handling |
| DOM operations | `src/offscreen/` offscreen.ts | For operations requiring offscreen document |
| Trust Database | `src/utils/trustDb/` | Domain trust verification with 3-step check |
| Permission Manager | `src/utils/permissionManager.ts` | chrome.permissions API wrapper + denied domain tracking |
| CSP Settings | `src/dashboard/cspSettings.ts` | Conditional CSP configuration for AI providers |
| CLI (Rust) | `cli/` | Read-only inspection CLI over the exported history `.db` (Beta: not published to crates.io). The crate's code + tests are the specification; DB schema contract is pinned by `cli/tests/fixtures/schema.sql` (regenerate with `node scripts/gen-cli-schema-fixture.mjs`; drift test `scripts/__tests__/cliSchemaFixture.test.ts`) |

**Before implementing major features**, review [ADR/](ADR/) for existing architectural decisions and consistency.
