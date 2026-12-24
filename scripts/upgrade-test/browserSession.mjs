/**
 * browserSession.mjs — Persistent-profile Edge / Brave sessions for the 6.8 upgrade test.
 *
 * Unlike scripts/ga-smoke/drivers/chromiumDriver.mjs (fresh profile every time),
 * these sessions reuse one profile directory and one fixed unpacked-extension
 * directory across launches. An unpacked extension without a manifest `key`
 * gets its ID from the absolute directory path, so replacing the directory
 * contents between launches keeps the ID and the profile data, and Chromium
 * treats the new manifest version as an update of the same extension.
 *
 * Edge accepts `--load-extension`, which re-reads the directory on every launch.
 * Brave (branded Chromium 137+) ignores `--load-extension`, so the first launch
 * installs through CDP `Extensions.loadUnpacked` (needs
 * `--enable-unsafe-extension-debugging`). On later launches the session first
 * checks whether the profile already re-loaded the extension from the same
 * path, and only falls back to `Extensions.loadUnpacked` when it did not.
 */

import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolveBrowserExecutable } from '../ga-smoke/buildAndVerifyArtifacts.mjs';

const SW_WAIT_MS = 15_000;
const POLL_MS = 200;

async function waitForExtensionWorker(context, extensionId, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const sw = context
      .serviceWorkers()
      .find((w) => (extensionId ? w.url().startsWith(`chrome-extension://${extensionId}/`) : w.url().startsWith('chrome-extension://')));
    if (sw) return sw;
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
  return null;
}

async function extensionPageLoads(context, extensionId) {
  const page = await context.newPage();
  try {
    const res = await page.goto(`chrome-extension://${extensionId}/manifest.json`, { timeout: 5000 });
    return Boolean(res && res.ok());
  } catch {
    return false;
  } finally {
    await page.close().catch(() => undefined);
  }
}

/**
 * Launch `browserName` ('edge' | 'brave') on a persistent profile with the
 * unpacked extension at `extDir`. `expectedId` is the ID from an earlier
 * launch of the same profile (undefined on the first launch).
 */
export async function launchPersistentSession({ browserName, extDir, profileDir, expectedId }) {
  if (!['edge', 'brave'].includes(browserName)) {
    throw new Error(`Unsupported browser for upgrade test: ${browserName}`);
  }
  mkdirSync(profileDir, { recursive: true });
  const braveExecutable = browserName === 'brave' ? resolveBrowserExecutable('brave') : null;
  if (browserName === 'brave' && !braveExecutable) {
    throw new Error('Brave Browser executable not found. Install Brave or set GA_SMOKE_BRAVE_BIN.');
  }
  const useCdpLoad = browserName === 'brave';
  const args = [
    '--no-first-run',
    '--no-default-browser-check',
    ...(useCdpLoad ? ['--enable-unsafe-extension-debugging'] : [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`]),
  ];

  const swErrors = [];
  const pageErrors = [];
  const context = await chromium.launchPersistentContext(profileDir, {
    ...(braveExecutable ? { executablePath: braveExecutable } : { channel: 'msedge' }),
    headless: false,
    ...(useCdpLoad ? { ignoreDefaultArgs: ['--disable-extensions'] } : {}),
    args,
    serviceWorkers: 'allow',
  });

  const watchWorker = (sw) => {
    sw.on('console', (msg) => {
      if (msg.type() === 'error') swErrors.push(msg.text());
    });
  };
  context.serviceWorkers().forEach(watchWorker);
  context.on('serviceworker', watchWorker);
  const watchPage = (p) => {
    p.on('pageerror', (err) => pageErrors.push(`${p.url()} ${err.message}`));
  };
  context.pages().forEach(watchPage);
  context.on('page', watchPage);

  const browser = context.browser();
  const browserVersion = browser?.version() ?? 'unknown';
  let extensionId = expectedId ?? '';
  let loadMethod = '';

  const cdp = useCdpLoad ? await browser.newBrowserCDPSession() : null;
  if (useCdpLoad) {
    let persisted = false;
    if (expectedId) {
      persisted = Boolean(await waitForExtensionWorker(context, expectedId, 5000)) || (await extensionPageLoads(context, expectedId));
    }
    if (persisted) {
      loadMethod = 'profile re-loaded the unpacked extension from the same path';
    } else {
      const loaded = await cdp.send('Extensions.loadUnpacked', { path: extDir });
      extensionId = loaded?.id ?? '';
      loadMethod = 'CDP Extensions.loadUnpacked';
    }
    // Messages sent before the worker is registered are lost, so make sure it
    // runs before any page talks to it (same wake-up as the GA smoke driver).
    if (extensionId && !(await waitForExtensionWorker(context, extensionId, 4000))) {
      const wake = await context.newPage();
      await wake.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await waitForExtensionWorker(context, extensionId, SW_WAIT_MS);
      await wake.close().catch(() => undefined);
    }
  } else {
    const sw = await waitForExtensionWorker(context, expectedId, SW_WAIT_MS);
    if (!sw) {
      await context.close().catch(() => undefined);
      throw new Error(`${browserName}: extension service worker did not start within ${SW_WAIT_MS}ms`);
    }
    extensionId = sw.url().split('/')[2] ?? '';
    loadMethod = '--load-extension';
  }
  if (!extensionId) {
    await context.close().catch(() => undefined);
    throw new Error(`${browserName}: could not determine extension ID`);
  }

  const origin = `chrome-extension://${extensionId}`;

  return {
    browserName,
    browserVersion,
    extensionId,
    loadMethod,
    context,
    swErrors,
    pageErrors,
    async openPage(relativePath) {
      const page = await context.newPage();
      page.on('dialog', (d) => {
        d.accept().catch(() => undefined);
      });
      await page.goto(`${origin}/${relativePath}`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => typeof chrome !== 'undefined' && Boolean(chrome.storage?.local), null, {
        timeout: SW_WAIT_MS,
      });
      return page;
    },
    /**
     * Re-read the (already replaced) extension directory while the browser
     * runs. Edge: chrome.runtime.reload() from an extension page. Brave: its
     * CDP-loaded extension is unloaded for good by runtime.reload(), so the
     * same path is loaded again through CDP, which reloads the same ID.
     */
    async reloadFromDisk() {
      if (cdp) {
        const loaded = await cdp.send('Extensions.loadUnpacked', { path: extDir });
        if (loaded?.id !== extensionId) throw new Error(`reload changed the extension ID: ${extensionId} -> ${loaded?.id}`);
        return 'CDP Extensions.loadUnpacked (same path)';
      }
      const page = await context.newPage();
      await page.goto(`${origin}/options.html`, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => setTimeout(() => chrome.runtime.reload(), 50)).catch(() => undefined);
      await page.waitForEvent('close', { timeout: 10_000 }).catch(() => undefined);
      return 'chrome.runtime.reload()';
    },
    async close() {
      await context.close().catch(() => undefined);
    },
  };
}
