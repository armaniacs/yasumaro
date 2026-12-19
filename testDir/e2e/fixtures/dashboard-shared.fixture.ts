/**
 * Shared dashboard-launch skeleton for the dashboard E2E fixtures.
 *
 * Unifies the triplicated context / extensionId / pages()[0] / goto /
 * wait backbone previously copy-pasted across dashboard.fixture.ts,
 * dashboard-locale.fixture.ts and dashboard-issue-report.fixture.ts. Per-spec
 * differences (seed policy, locale, extra page stubs) are injected via
 * options; each caller file keeps only its seed definition.
 */
import { expect, Page } from '@playwright/test';
import type { ChromiumBrowserContext } from 'playwright';
import {
  HEADLESS_FIXME_MESSAGE,
  resolveExtensionId,
  type ExtensionSeedPolicy,
} from './launchExtensionContext.js';
import {
  sharedExtensionBase,
  launchFreshContext,
  type SharedContextOptions,
} from './extension-shared.fixture.js';

/** Extra per-spec browser stub injected before navigating to options.html. */
export type DashboardInitScript = {
  script: (arg: unknown) => void;
  arg?: unknown;
};

export type CreateDashboardFixtureOptions = {
  seedPolicy: ExtensionSeedPolicy;
  /**
   * Fixed browser UI locale (--lang + Playwright locale option).
   * When omitted, the Playwright `locale` fixture is forwarded instead, so
   * specs parameterized via test.use({ locale }) keep working while specs
   * without a locale pin launch exactly as before (undefined = unset).
   */
  locale?: string | undefined;
  initScript?: DashboardInitScript;
};

export type DashboardFixtures = {
  context: ChromiumBrowserContext;
  extensionId: string;
  dashboardPage: Page;
};

export function createDashboardFixture(options: CreateDashboardFixtureOptions) {
  const { seedPolicy, initScript } = options;
  const fixedLocale = options.locale;

  const test = sharedExtensionBase.extend<SharedContextOptions & DashboardFixtures>({
    context: async ({ locale, headless, sharedContext, sharedExtensionManager }, use, testInfo) => {
      const started = Date.now();
      const effectiveLocale = fixedLocale ?? locale ?? undefined;

      if (!sharedContext) {
        const launched = await launchFreshContext({
          ...(effectiveLocale ? { locale: effectiveLocale } : {}),
          headless,
          seedPolicy,
        });
        if (!launched) {
          test.fixme(true, HEADLESS_FIXME_MESSAGE);
          return;
        }
        const readyAt = Date.now();
        await use(launched.context as ChromiumBrowserContext);
        try {
          await launched.context.close();
        } finally {
          sharedExtensionManager.recordFreshTest(testInfo, {
            started,
            readyAt,
            launchMs: launched.launchMs,
          });
        }
        return;
      }

      const handle = await sharedExtensionManager.acquire(
        testInfo,
        { locale: effectiveLocale, headless },
        seedPolicy,
      );
      if (!handle) {
        test.fixme(true, HEADLESS_FIXME_MESSAGE);
        return;
      }
      try {
        await use(handle.context as ChromiumBrowserContext);
      } finally {
        await sharedExtensionManager.finishSharedTest(testInfo, handle, started);
      }
    },

    extensionId: async ({ context }, use) => {
      if (!context) return;
      await use(await resolveExtensionId(context));
    },

    dashboardPage: async ({ context, extensionId, sharedContext }, use) => {
      const pages = context.pages();
      const page: Page = !sharedContext && pages[0] ? pages[0] : await context.newPage();

      page.on('console', msg => {
        console.log(`[Dashboard Console] ${msg.type()}: ${msg.text()}`);
      });

      if (initScript) {
        await page.addInitScript(initScript.script, initScript.arg);
      }

      await page.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle' });

      // Wait for the General panel's async mount() (getSettings() + loadGeneralSettings())
      // to finish wiring up the AI provider select listeners before tests interact with it.
      // refreshMultiVisibility() runs once during mount() and sets the default provider's
      // settings panel (Gemini) to display:block — a reliable signal that mount() completed.
      await expect(page.locator('#geminiSettings')).toBeVisible();

      try {
        await use(page);
      } finally {
        if (sharedContext) await page.close().catch(() => undefined);
      }
    },
  });

  return test;
}
