/**
 * File-scoped extension context sharing (PBI 2026-12-18-07).
 *
 * Every fixture used to launch a fresh Chromium context per test (0.6-0.8s
 * fixed cost). This module owns a worker-scoped manager that keeps at most one
 * context alive, keyed by spec file plus launch-affecting options, and a
 * test-scoped reset that restores storage/SQLite between tests. Pages are
 * always created fresh per test by each fixture factory.
 *
 * Opt-out: fixtures extend `sharedExtensionBase`, whose `sharedContext`
 * option defaults to true. Specs that mutate SW memory / browser-level state
 * (crypto, alarms, offline, consent withdrawal, order-dependent flows) set
 * `test.use({ sharedContext: false })` with a comment explaining why.
 */
import { test as base, type BrowserContext, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import {
  buildSharedSeedPayload,
  launchExtensionContext,
  resolveExtensionId,
  type ExtensionSeedPolicy,
  type LaunchExtensionContextOptions,
} from './launchExtensionContext.js';
import { createDashboardSqliteClient, type DashboardSqliteClient } from './dashboardSqliteHelpers.js';

export type SharedContextOptions = {
  /** false keeps the legacy one-context-per-test behaviour for this spec. */
  sharedContext: boolean;
};

export type SharedLaunchOptions = {
  locale?: string | undefined;
  headless?: boolean | undefined;
};

export type SharedWorkerFixtures = {
  sharedExtensionManager: SharedExtensionManager;
};

/** Keys that outlive a single test in the same profile (migration state). */
const PRESERVED_STORAGE_KEYS = [
  'settings_migrated',
  'legacyStoreReadOnly',
  'yasumaro_migration_status',
] as const;

type ActiveContext = {
  key: string;
  context: BrowserContext;
  extensionId: string;
  resetPage: Page;
  client: DashboardSqliteClient;
  launchMs: number;
};

export type SharedContextHandle = {
  context: BrowserContext;
  extensionId: string;
  reused: boolean;
  readyAt: number;
  resetMs: number;
  launchMs: number;
};

export type TestMetrics = {
  file: string;
  title: string;
  shared: boolean;
  reused: boolean;
  launchMs: number;
  resetMs: number;
  bodyMs: number;
  totalMs: number;
};

type MetricsSummary = {
  tests: number;
  sharedTests: number;
  optOutTests: number;
  contextLaunches: number;
  launchTotalMs: number;
  resetTotalMs: number;
  bodyTotalMs: number;
};

function displayFile(file: string): string {
  const relative = path.relative(process.cwd(), file);
  return relative === '' ? file : relative;
}

export class SharedExtensionManager {
  private active: ActiveContext | null = null;
  private readonly summary: MetricsSummary = {
    tests: 0,
    sharedTests: 0,
    optOutTests: 0,
    contextLaunches: 0,
    launchTotalMs: 0,
    resetTotalMs: 0,
    bodyTotalMs: 0,
  };

  async acquire(
    testInfo: TestInfo,
    options: SharedLaunchOptions,
    seedPolicy?: ExtensionSeedPolicy,
  ): Promise<SharedContextHandle | null> {
    const key = JSON.stringify({
      project: testInfo.project.name,
      file: testInfo.file,
      locale: options.locale ?? null,
      headless: options.headless ?? null,
    });

    let reused = this.active?.key === key;
    if (!this.active || this.active.key !== key) {
      await this.disposeActive();
      this.active = await this.launch(key, options);
      if (!this.active) return null;
      reused = false;
    }

    let entry = this.active;
    let resetMs: number;
    try {
      resetMs = await this.resetForTest(entry, seedPolicy, reused);
    } catch (error) {
      if (!reused) throw error;
      // A stale context after a failed reset is rebuilt once so the next test
      // does not inherit a half-reset profile.
      await this.disposeActive();
      this.active = await this.launch(key, options);
      if (!this.active) return null;
      entry = this.active;
      reused = false;
      resetMs = await this.resetForTest(entry, seedPolicy, false);
    }

    return {
      context: entry.context,
      extensionId: entry.extensionId,
      reused,
      readyAt: Date.now(),
      resetMs,
      launchMs: reused ? 0 : entry.launchMs,
    };
  }

  async finishSharedTest(testInfo: TestInfo, handle: SharedContextHandle, started: number): Promise<void> {
    const entry = this.active;
    if (entry) {
      try {
        await entry.context.setOffline(false);
      } catch {
        // Context may already be closed by a failed test.
      }
      const pages = entry.context.pages();
      await Promise.all(
        pages
          .filter((page) => page !== entry.resetPage)
          .map((page) => page.close().catch(() => undefined)),
      );
    }
    this.recordTest({
      file: displayFile(testInfo.file),
      title: testInfo.title,
      shared: true,
      reused: handle.reused,
      launchMs: handle.launchMs,
      resetMs: handle.resetMs,
      bodyMs: Math.max(0, Date.now() - handle.readyAt),
      totalMs: Math.max(0, Date.now() - started),
    });
  }

  recordFreshTest(
    testInfo: TestInfo,
    timing: { started: number; readyAt: number; launchMs: number },
  ): void {
    this.summary.contextLaunches += 1;
    this.summary.launchTotalMs += timing.launchMs;
    this.recordTest({
      file: displayFile(testInfo.file),
      title: testInfo.title,
      shared: false,
      reused: false,
      launchMs: timing.launchMs,
      resetMs: 0,
      bodyMs: Math.max(0, Date.now() - timing.readyAt),
      totalMs: Math.max(0, Date.now() - timing.started),
    });
  }

  async dispose(): Promise<void> {
    await this.disposeActive();
    console.log(`[e2e-context-summary] ${JSON.stringify(this.summary)}`);
  }

  private recordTest(entry: TestMetrics): void {
    this.summary.tests += 1;
    if (entry.shared) {
      this.summary.sharedTests += 1;
    } else {
      this.summary.optOutTests += 1;
    }
    this.summary.resetTotalMs += entry.resetMs;
    this.summary.bodyTotalMs += entry.bodyMs;
    console.log(`[e2e-context] ${JSON.stringify(entry)}`);
  }

  private async launch(key: string, options: SharedLaunchOptions): Promise<ActiveContext | null> {
    const launchStarted = Date.now();
    const launchOptions: LaunchExtensionContextOptions = {
      ...(options.locale ? { locale: options.locale } : {}),
      ...(options.headless !== undefined ? { headless: options.headless } : {}),
    };
    const context = await launchExtensionContext(launchOptions);
    if (!context) return null;

    const extensionId = await resolveExtensionId(context);
    // Minimal extension page with no service-worker messaging on load: keeps
    // one stable sender for cross-test storage/SQLite reset without loading
    // the dashboard or popup app.
    const resetPage = await context.newPage();
    await resetPage.goto(`chrome-extension://${extensionId}/permissions.html`);
    for (const page of context.pages()) {
      if (page !== resetPage) await page.close().catch(() => undefined);
    }

    const launchMs = Date.now() - launchStarted;
    this.summary.contextLaunches += 1;
    this.summary.launchTotalMs += launchMs;
    return {
      key,
      context,
      extensionId,
      resetPage,
      client: createDashboardSqliteClient(resetPage),
      launchMs,
    };
  }

  private async resetForTest(
    entry: ActiveContext,
    seedPolicy: ExtensionSeedPolicy | undefined,
    reused: boolean,
  ): Promise<number> {
    const started = Date.now();
    const payload = seedPolicy ? buildSharedSeedPayload(seedPolicy) : {};
    await entry.resetPage.evaluate(
      async ({ payload, preserveKeys }) => {
        const preserved = await chrome.storage.local.get([...preserveKeys]);
        await chrome.storage.local.clear();
        await chrome.storage.session.clear();
        const next: Record<string, unknown> = {};
        for (const key of preserveKeys) {
          if (preserved[key] !== undefined) next[key] = preserved[key];
        }
        Object.assign(next, payload);
        if (Object.keys(next).length > 0) {
          await chrome.storage.local.set(next);
        }
      },
      { payload, preserveKeys: [...PRESERVED_STORAGE_KEYS] },
    );

    if (reused) {
      const clearToken = await entry.client.tokenFor('clear_all', []);
      const response = await entry.client.dashboardMsg({ subtype: 'clear_all', confirmToken: clearToken });
      if (!response || response.success !== true) {
        throw new Error(`shared reset clear_all failed: ${JSON.stringify(response)}`);
      }
    }
    return Date.now() - started;
  }

  private async disposeActive(): Promise<void> {
    const entry = this.active;
    this.active = null;
    if (!entry) return;
    await entry.context.close().catch(() => undefined);
  }
}

export const sharedExtensionBase = base.extend<SharedContextOptions, SharedWorkerFixtures>({
  sharedContext: [true, { option: true }],
  sharedExtensionManager: [
    async ({}, use) => {
      const manager = new SharedExtensionManager();
      await use(manager);
      await manager.dispose();
    },
    { scope: 'worker' },
  ],
});

export async function launchFreshContext(
  options: SharedLaunchOptions & { seedPolicy?: ExtensionSeedPolicy },
): Promise<{ context: BrowserContext; launchMs: number } | null> {
  const started = Date.now();
  const context = await launchExtensionContext(options);
  if (!context) return null;
  return { context, launchMs: Date.now() - started };
}
