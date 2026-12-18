import os from 'node:os';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for Yasumaro Chrome Extension
 * 
 * This configuration is set up for E2E testing of the extension's popup UI
 * and content script functionality.
 */
if (process.platform === 'darwin') {
  // macOS app-data protection blocks the Playwright Firefox build from
  // ~/Library/Application Support/Firefox, causing "Could not find profile folder".
  // Its throwaway test data can safely live in a temporary directory instead.
  process.env.MOZ_APP_DATA ??= path.join(os.tmpdir(), 'yasumaro-playwright-firefox-app-data');
}

export default defineConfig({
  testDir: './e2e',
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* No retries anywhere (PBI 2026-09-26-06): a retry hides the first failure
   * the same way a fixed sleep hides a race. All four extension projects pass
   * with retries=0, so a flaky first run must be fixed at the cause. */
  retries: 0,
  /* Opt out of parallel tests on CI. */
  // playwright treats an absent workers key the same as undefined (defaults);
  // the conditional spread only satisfies exactOptionalPropertyTypes.
  ...(process.env.CI ? { workers: 1 } : {}),
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [['html'], ['list']],
  /* Global test timeout */
  timeout: 30_000,
  /* Assertion timeout */
  expect: {
    timeout: 5_000,
  },
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page/goto('/')`. */
    // baseURL: 'http://127.0.0.1:3000',

    /* Keep the trace for every failed test. With retries disabled, the old
     * 'on-first-retry' could never fire and failures were left without a trace. */
    trace: 'retain-on-failure',
    /* Capture screenshot on failure */
    screenshot: 'only-on-failure',
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      grep: /^(?!.*@(?:interaction|extension|a11y|redirect))/,
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'firefox',
      grep: /^(?!.*@(?:interaction|extension|a11y|redirect))/,
      use: { ...devices['Desktop Firefox'] },
    },

    {
      // PBI 2026-10-19-04: the redirect-policy spec binds a fixture HTTP server on
      // one of the four PERMITTED loopback ports. Four ports cannot support a
      // worker pool, so the spec runs alone (`workers: 1`) instead of racing for
      // them — a second parallel worker otherwise fails with "no permitted
      // loopback port is free".
      name: 'redirect-policy',
      testDir: './e2e',
      grep: /@redirect/,
      fullyParallel: false,
      workers: 1,
      timeout: 30_000,
      expect: { timeout: 5_000 },
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'extension',
      testDir: './e2e',
      grep: /@extension/,  // Only run tests tagged @extension
      // 20 specs are tagged `@interaction @extension` because they need
      // chrome.* APIs. The interaction project below is their home (headed
      // Chromium); without this exclusion both projects ran the same 20 tests
      // (~25s per CI run) and only the headless copy was redundant.
      grepInvert: /@interaction/,
      // PBI 2026-11-24-20: real-time-heavy specs (stay/scroll/flood-guard)
      // live in extension-heavy below. testIgnore keeps the fast
      // `--project=extension` run free of them; CI names both projects
      // (`--project=extension --project=extension-heavy`).
      //
      // PBI 2026-12-18-10: every file under e2e/usability/ also carries
      // @extension, so without this ignore the usability suite (48 tests,
      // 94.3s in the sharded CI run) ran in both the test job and the
      // usability job. The usability project below owns that directory.
      testIgnore: [
        '**/content-script-recording.spec.ts',
        '**/capture-late-rescan.spec.ts',
        '**/overcut-guard-recording.spec.ts',
        '**/recording-traceId.spec.ts',
        '**/session-timeline-reminders.spec.ts',
        '**/manual-entry-routes.spec.ts',
        '**/usability/**',
      ],
      timeout: 60_000,
      expect: { timeout: 15_000 },
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
      },
    },

    {
      // PBI 2026-11-24-20: real-time-heavy group (stay/scroll/flood-guard).
      // Run alone with `--project=extension-heavy`; the default fast run
      // uses `--project=extension` to exclude it.
      name: 'extension-heavy',
      testDir: './e2e',
      grep: /@extension/,
      testMatch: [
        '**/content-script-recording.spec.ts',
        '**/capture-late-rescan.spec.ts',
        '**/overcut-guard-recording.spec.ts',
        '**/recording-traceId.spec.ts',
        '**/session-timeline-reminders.spec.ts',
        // The privacy-confirm flow fixture waits out the real stay threshold
        // (~5s) on its Cache-Control: private page, so the spec belongs to
        // the real-time-heavy group with the other stay/scroll specs.
        '**/manual-entry-routes.spec.ts',
      ],
      timeout: 60_000,
      expect: { timeout: 15_000 },
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
      },
    },

    {
      name: 'interaction',
      testDir: './e2e',
      grep: /@interaction/,  // Extension-context tests requiring chrome.* APIs (headed Chromium only)
      timeout: 60_000,
      expect: { timeout: 15_000 },
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
        headless: false,
      },
    },

    {
      name: 'a11y',
      testDir: './e2e',
      grep: /@a11y/,  // Only run accessibility tests
      timeout: 60_000,
      expect: { timeout: 15_000 },
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
      },
    },
    {
      // Usability suite (PBI 2026-09-13 backlog 0913a): task-completion,
      // a11y, i18n-layout, and friction-metrics specs. Scoped by directory
      // rather than a grep tag: every file here carries @extension too, so the
      // extension project excludes `**/usability/**` (PBI 2026-12-18-10) and
      // this project plus the usability CI job own the directory. Run this
      // project or the whole suite for usability coverage; `--project=extension`
      // alone no longer includes it.
      name: 'usability',
      testDir: './e2e/usability',
      timeout: 60_000,
      expect: { timeout: 15_000 },
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
      },
    },
  ],

  /* Run your local dev server before starting the tests */
  webServer: {
    command: 'node e2e/test-pages/server.mjs',
    port: 8080,
    reuseExistingServer: !process.env.CI,
  },
});
