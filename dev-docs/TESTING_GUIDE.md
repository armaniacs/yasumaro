# Testing Guide

> Manual testing requirements, scenarios, and limitations. Test commands (`npm test`, `test:watch`, `test:coverage`, `test:e2e`, `test:e2e:ui`, `type-check`, `validate`) are documented in [CONTRIBUTING.md](../CONTRIBUTING.md). Referenced from [AGENTS.md](../AGENTS.md).

## Manual Testing Required

Automated tests have limitations due to Chrome Extension architecture. Manual verification needed for:

- Chrome extension loading and permissions
- Actual Chrome extension functionality
- Real AI provider API calls
- Obsidian Local REST API integration
- Content script injection on real websites
- Notification consent withdrawal: consent → a privacy-confirm notification Save → withdraw consent → click the same notification's Save again → the record count must not increase and `privacy_consent_required` appears in the service worker log (handler-level behavior is pinned by `src/background/handlers/__tests__/notificationHandlers.test.ts`; the deployed click path is manual, PBI 2026-10-18-04)
- GA release smoke: the 3-browser checklist is [manual-tests/release-ga-smoke.md](manual-tests/release-ga-smoke.md) (10 flows, auto-test mapping, per-version run log)

## Test Environment Setup

1. Chrome browser with Developer Mode enabled
2. Obsidian with Local REST API plugin installed
3. Valid API keys for at least one AI provider
4. Test daily notes directory structure

## Key Test Scenarios

| Scenario | Coverage |
|----------|----------|
| Multiple AI provider configurations | `src/background/aiClient.ts`, `src/background/ai/providers/*.ts` |
| Various Obsidian daily note path formats | `src/background/obsidianClient.ts` |
| Different web page structures for content extraction | `src/content/extractor.ts` |
| Network failure scenarios | All API clients |
| Chrome extension permission states | `manifest.json` |
| Accessibility compliance | Lighthouse/axe DevTools |
| i18n coverage | `_locales/*` messages.json |

## Testing Limitations

- Cannot fully emulate Chrome Extension APIs in Jest
- Content script tests require jsdom environment
- Service worker tests have limitations
- Always verify with actual Chrome browser
- **Firefox**: the extension-level E2E (moz-extension:// origin) cannot be automated ― Playwright only loads extensions in Chromium, and Playwright's Firefox build rejects unsigned sideloaded extensions (release-channel signature enforcement is locked; see PBI 2026-09-14-10 for the experiment record). Firefox coverage is: VFS probe + worker smoke + PII sanitizer WASM core probe in CI (`firefox-storage` job, real dist artifacts on http origin) + the manual checklist below. The WASM probe (`firefox-pii-wasm-probe.spec.ts`) is the automated Firefox-engine companion to Chromium's `pii-wasm-initialization.spec.ts`: it drives the committed `pii_sanitizer_bg.wasm` through init-from-same-origin-URL + masking inside a Firefox module worker; the extension-context `chrome.runtime.getURL` path itself stays under the manual checklist.

### Firefox manual smoke procedure

1. `npm run build:firefox` → `dist/firefox-mv3/`
2. `about:debugging#/runtime/this-firefox` → "Load Temporary Add-on…" → `manifest.json`
3. Verify: consent modal → record a page → dashboard search (FTS5) → preset switching (AI Summary Cleansing panel) → restart Firefox → records persist and no consent re-prompt
4. Diagnostics panel → SQLite test (final OPFS confirmation on the moz-extension:// origin)
5. PII sanitizer WASM init: with the browser console open, record a page whose content contains an email address → confirm no `PII WASM module unavailable` / `PII WASM sanitize call failed` warning is logged by the service worker (same assertion Chromium's `pii-wasm-initialization.spec.ts` automates)
6. Self-signed HTTPS + certificate guidance (PBI 2026-09-26-09) ― requires a Local REST API instance serving HTTPS with a self-signed certificate, and a host that is **not** in Firefox's certificate store:
   1. Start Obsidian with the Local REST API plugin on HTTPS (`https`, non-default port, e.g. `27124`) and do **not** import the CA into Firefox.
   2. Dashboard → general settings → **Test Connection**. Expect: the failure sentence, a **"Click here to accept self-signed certificate"** link whose href is `https://<configured host>:<configured port>/` (not a hardcoded `127.0.0.1`), and the Firefox-specific two-route note (open the URL in a tab to add an exception, or import the CA under Settings → Privacy & Security → Certificates).
   3. Click the link, complete the exception in the opened tab, then **Test Connection** again → expect success.
   4. Record a page → confirm the entry lands in the daily note (the whole flow, not just the handshake).
   5. Negative cases: switch the protocol field to `http` and repeat → no certificate link; point Host at an unreachable port so the test times out → timeout sentence, still no certificate link.
   6. Same run in Chromium → the link appears but the Firefox-specific note does not.

## E2E environment differences

Rules for assertions and navigation that depend on the machine running the
spec. Keep specs passing both on Linux CI and on macOS local runs.

- **chrome.i18n wording**: Linux CI reflects `--lang` into
  `chrome.i18n.getMessage()`, but macOS Chrome for Testing resolves
  chrome.i18n against the OS UI locale and ignores `--lang`. An i18n-keyed
  wording assertion must therefore accept both locales (e.g.
  `/2 articles|2 件の記事/`, as in `testDir/e2e/similarity-cluster.spec.ts`)
  or be documented as Linux-CI-only in the spec.
- **Dashboard settings subgroups**: the settings panels stay collapsed until
  the Initial Setup button is pressed. Navigate through real user clicks
  (e.g. `button[data-panel="panel-general"]`, then
  `button[data-panel="panel-privacy"]`) instead of assuming a panel is
  directly visible.
- **No real-time waits**: E2E follows the same rule as unit tests (poll a
  readiness condition with an upper bound; keep polling intervals at 10
  seconds or less). See [TEST_RULE.md](TEST_RULE.md).
- **On-device AI in Ask history E2E**: CI has no on-device model, so the
  answered scenarios install a fake `globalThis.LanguageModel` in the service
  worker (`testDir/e2e/fixtures/fakeBuiltInAi.ts`, PBI 2026-12-18-08) and
  assert the wiring (local_only route, evidence prompt) rather than model
  quality. To run the same spec against a real on-device model locally, set
  `E2E_REAL_BUILTIN_AI=1` with headed Chromium that has the Prompt API; the
  fake is skipped then. Note the ask search matches the question text literally
  (FTS trigram / LIKE), so a question must contain a term that occurs in the
  seeded rows to find evidence.
- **Headed launch and SW-initiated downloads**: `launchExtensionContext` forwards
  the project's `headless` option (the `interaction` project sets
  `headless: false`, so its tests run headed under xvfb in CI). Even headed,
  `chrome.downloads.download` from the service worker never surfaces as a page
  `download` event; the research-report specs capture the SW call's arguments
  via `serviceWorkers()[0].evaluate` and decode the `data:` URL instead.
- **Extension context sharing (PBI 2026-12-18-07)**: extension-backed fixtures
  extend `testDir/e2e/fixtures/extension-shared.fixture.ts` and share one
  Chromium context per spec file + launch options (`locale`, `headless`) by
  default. Each test still gets a fresh page. Between tests the manager clears
  `chrome.storage.local` / `chrome.storage.session` and SQLite rows, preserves
  migration markers (`settings_migrated`, `legacyStoreReadOnly`,
  `yasumaro_migration_status`), and re-applies the fixture's seed policy from
  Node (never an init script, so reload/persistence tests are unaffected). A
  spec that mutates SW memory, encryption/lock state, alarms, or other
  browser-level state per test opts out with `test.use({ sharedContext: false })`
  and a one-line reason comment. Each test logs `[e2e-context]` (reused,
  launchMs, resetMs, bodyMs) and each worker logs `[e2e-context-summary]`
  (tests, sharedTests, optOutTests, contextLaunches, timings).

## Rust CLI schema fixtures

The CLI under `cli/` reads exported `.db` files, so its end-to-end tests (`cli/tests/e2e.rs`) build their databases from SQL fixtures generated from the extension schema:

| Fixture | Shape |
|---------|-------|
| `cli/tests/fixtures/schema.sql` | Dashboard `.db` export: the boot sequence of `src/offscreen/sqliteBoot.ts` (schema, migrations, FTS5 and its triggers) |
| `cli/tests/fixtures/archive-schema.sql` | Archive panel `.db`: `ARCHIVE_SCHEMA_STATEMENTS` in `src/offscreen/schema.ts` (no FTS5) |
| `cli/tests/fixtures/cli-columns.txt` | `browsing_logs` columns the CLI reads (hand-maintained, equal to `DISPLAY_COLUMNS` in `cli/src/queries.rs`) |

- Regenerate after any change to `src/offscreen/schema.ts` or `src/offscreen/migrations.ts`, then commit the result: `npm run gen:cli-schema-fixture`
- Drift check: `scripts/__tests__/cliSchemaFixture.test.ts` (part of `npm test`) compares the generated SQL with the committed fixtures and fails with the regenerate command in its message; it also checks every name in `cli-columns.txt` against `id` + `COLUMN_NAMES`.
- `cargo test` reads the fixtures only and never runs node; the generation logic lives in `scripts/cliSchemaFixture.ts` (better-sqlite3), shared by the script and the drift test.

## Test-support placement convention (PBI-14)

- Test-only doubles, fakes, and seams live under `src/**/__tests__/helpers/` (e.g. `src/content/__tests__/helpers/`, existing `src/background/__tests__/helpers/`).
- Production files must not define test-only symbols; production code must not import from `__tests__/helpers/`.
- New suffixes (`*.testkit.ts`) or top-level `src/test-support/` directories are not used.
- chrome-dependent handlers are split into a deps-injected named function in `src/` (entrypoint only registers) so unit tests call them without chrome mocks.

After code changes, run `npm run build` before testing in Chrome Extension.
