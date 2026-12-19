import { BrowserContext } from '@playwright/test';
import {
  resolveExtensionId,
  HEADLESS_FIXME_MESSAGE,
} from './launchExtensionContext.js';
import {
  sharedExtensionBase,
  launchFreshContext,
  type SharedContextOptions,
} from './extension-shared.fixture.js';

type ExtensionFixtures = {
  context: BrowserContext;
  extensionId: string;
};

export interface ExtensionFixtureOptions extends SharedContextOptions {
  /**
   * Fixed browser UI locale (--lang + Playwright locale option). Omitted by
   * default, so specs without a locale pin launch exactly as before; a spec
   * that asserts chrome.i18n wording pins it via test.use({ locale }).
   */
  locale?: string | undefined;
}

export const test = sharedExtensionBase.extend<ExtensionFixtureOptions & ExtensionFixtures>({
  context: async ({ locale, headless, sharedContext, sharedExtensionManager }, use, testInfo) => {
    const started = Date.now();
    if (!sharedContext) {
      // Opt-out: one fresh context per test, including the legacy init-script
      // seed path, for specs whose state cannot be reset between tests.
      const launched = await launchFreshContext({ locale, headless });
      if (!launched) {
        test.fixme(true, HEADLESS_FIXME_MESSAGE);
        return;
      }
      const readyAt = Date.now();
      await use(launched.context);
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

    const handle = await sharedExtensionManager.acquire(testInfo, { locale, headless });
    if (!handle) {
      test.fixme(true, HEADLESS_FIXME_MESSAGE);
      return;
    }
    try {
      await use(handle.context);
    } finally {
      await sharedExtensionManager.finishSharedTest(testInfo, handle, started);
    }
  },

  extensionId: async ({ context }, use) => {
    if (!context) return;
    await use(await resolveExtensionId(context));
  },
});

export { expect } from '@playwright/test';
