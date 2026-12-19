import { expect, type BrowserContext, type Page } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { test } from './fixtures/extension.fixture.js';
import { enableE2EProbe, waitForE2EProbeInit } from './fixtures/e2eProbe.js';
import {
  openOptionsPage,
  createDashboardSqliteClient,
  type DashboardSqliteClient,
} from './fixtures/dashboardSqliteHelpers.js';
import { seedPrivacyConsent } from './fixtures/privacyConsentSeed.js';
import { pickLoopbackPort, listenHttp } from './fixtures/localServers.js';
// Opt-out (PBI 2026-12-18-07): extension-heavy real-time spec; SW/tab state must not leak across tests.
test.use({ sharedContext: false });

/**
 * manual-entry-routes.spec.ts
 *
 * E2E for the manual record entry routes that Chrome fires only from
 * browser-outer UI (GA smoke item 3: omnibox keyword `y`, keyboard shortcut
 * Alt+Shift+Y, context menu) and for the privacy-confirm notification Save
 * click (GA smoke item 7's deployed click path, PBI 2026-10-18-04).
 *
 * Chrome delivers these events from UI that neither CDP nor Playwright can
 * drive, so the spec invokes the exact handler instances the service worker
 * registered, through the probe-build-only `__owSwE2e` hook
 * (src/background/service-worker.ts), and asserts the deployed pipeline end
 * to end: real active-tab query, secure-URL gate, executeScript extraction,
 * SQLite commit, pending-page consumption, consent re-read. The single
 * uncovered link is Chrome itself delivering the OS/browser-UI event; the
 * real keystroke / menu click / OS notification click stays in
 * dev-docs/manual-tests/release-ga-smoke.md.
 *
 * Harness notes (same patterns as recording-traceId.spec.ts):
 * - The fixture server binds a ssrfGuard-permitted loopback port: the
 *   omnibox/keyboard/context routes extract the page with
 *   chrome.scripting.executeScript, which needs a host permission (or the
 *   activeTab grant a real user invocation carries). A programmatic handler
 *   call produces no grant, so the page must live on a granted origin.
 * - AI is mocked on the same server: without it the pipeline spends the poll
 *   window failing over real AI providers instead of committing the record.
 *
 * Requires a probe build (OW_E2E_PROBE=1, as built by .github/workflows/tests.yml).
 * Run: npx playwright test --config testDir/playwright.config.ts --project=extension-heavy
 */

const MANUAL_PAGE_PATH = '/manual-entry-page.html';
const PRIVATE_PAGE_PATH = '/manual-entry-private.html';
/** RECORD_CURRENT_PAGE_COMMAND (src/background/handlers/entryFrictionHandlers.ts). */
const RECORD_COMMAND = 'record-current-page';
/** The context menu id registered by contextMenuHandlers.ts. */
const MANUAL_RECORD_MENU_ID = 'yasumaro-manual-record';
/** PENDING_PAGES_KEY (src/utils/pendingStorage.ts). */
const PENDING_PAGES_KEY = 'pending_pages';
/** The mock AI summary marker (OpenAI-shape response body, >= SUMMARY_MIN_LENGTH). */
const AI_SUMMARY_MARKER =
  'E2E-ENTRY-ROUTES mock provider summary of the manual entry test page for verification purposes.';

let fixtureServer: Server | undefined;
let fixturePort = 0;
let MANUAL_PAGE_URL = '';
let PRIVATE_PAGE_URL = '';

/** Recordable page body: long enough that a 70% scroll clears the 50% gate. */
function testPageHtml(title: string): string {
  const paragraphs = Array.from(
    { length: 80 },
    (_, i) => `<p>Paragraph ${i + 1}: ${'lorem ipsum dolor sit amet '.repeat(8)}</p>`,
  ).join('\n');
  return `<!DOCTYPE html><html><head><title>${title}</title></head><body><h1>${title}</h1>${paragraphs}</body></html>`;
}

test.beforeAll(async () => {
  fixturePort = await pickLoopbackPort();
  MANUAL_PAGE_URL = `http://127.0.0.1:${fixturePort}${MANUAL_PAGE_PATH}`;
  PRIVATE_PAGE_URL = `http://127.0.0.1:${fixturePort}${PRIVATE_PAGE_PATH}`;
  fixtureServer = createServer((req, res) => {
    const pathOnly = (req.url || '/').split('?')[0] || '/';
    if (req.method === 'POST' && pathOnly === '/v1/chat/completions') {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => {
        chunks.push(c);
      });
      req.on('end', () => {
        const payload = {
          id: 'chatcmpl-e2e-entry-routes',
          object: 'chat.completion',
          created: Math.floor(Date.now() / 1000),
          model: 'e2e-mock-model',
          choices: [
            {
              index: 0,
              message: { role: 'assistant', content: AI_SUMMARY_MARKER },
              finish_reason: 'stop',
            },
          ],
          usage: { prompt_tokens: 50, completion_tokens: 20, total_tokens: 70 },
        };
        const body = JSON.stringify(payload);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
        res.end(body);
      });
      return;
    }
    if (pathOnly === MANUAL_PAGE_PATH) {
      const body = testPageHtml('Yasumaro E2E manual entry page');
      res.writeHead(200, { 'Content-Type': 'text/html', 'Content-Length': Buffer.byteLength(body) });
      res.end(body);
      return;
    }
    if (pathOnly === PRIVATE_PAGE_PATH) {
      // The privacy-confirm flow fixture: Cache-Control: private flips the
      // deployed webRequest-header privacy verdict for the automatic visit.
      const body = testPageHtml('Yasumaro E2E private page');
      res.writeHead(200, {
        'Content-Type': 'text/html',
        'Cache-Control': 'private',
        'Content-Length': Buffer.byteLength(body),
      });
      res.end(body);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  });
  await listenHttp(fixtureServer, fixturePort, '127.0.0.1');
});

test.afterAll(() => {
  fixtureServer?.close();
  fixtureServer = undefined;
});

/** Bounded live-SW resolve: poll aliveness instead of trusting a possibly stale worker ref. */
async function liveServiceWorker(context: BrowserContext) {
  const sw = context.serviceWorkers()[0];
  expect(sw, 'extension service worker must be running').toBeTruthy();
  await expect
    .poll(
      async () => {
        try {
          return (await sw!.evaluate(() => true)) === true;
        } catch {
          return false;
        }
      },
      { timeout: 10_000, intervals: [200] },
    )
    .toBe(true);
  return sw!;
}

/** The active-tab grant stand-in (what Chrome attaches to a real invocation). */
type ActiveTabGrant = { id: number; url: string; title?: string };

/**
 * Invoke one `__owSwE2e` handler in the service worker and await its
 * completion (the handler promise settles after the record attempt, so a
 * follow-up count read is honest). Throws a naming error when the hook is
 * missing, i.e. the dist was built without OW_E2E_PROBE=1.
 *
 * An optional grant is applied in the SAME evaluate, on purpose: the grant
 * lives on the service worker global, which MV3 wipes on any restart, so a
 * separate grant evaluate would race the invocation (a restart in between
 * silently degrades to the no-URL skip and a poll timeout).
 */
async function invokeHook(
  context: BrowserContext,
  name: string,
  args: unknown[],
  grant?: ActiveTabGrant,
): Promise<unknown> {
  const sw = await liveServiceWorker(context);
  return sw.evaluate(
    ([hookName, hookArgs, hookGrant]) => {
      const hook = (globalThis as { __owSwE2e?: Record<string, (...a: unknown[]) => Promise<unknown>> })
        .__owSwE2e;
      if (!hook || typeof hook[hookName] !== 'function') {
        throw new Error(`__owSwE2e.${hookName} missing - rebuild with OW_E2E_PROBE=1`);
      }
      if (hookGrant) {
        if (typeof hook.applyActiveTabGrant !== 'function') {
          throw new Error('__owSwE2e.applyActiveTabGrant missing - rebuild with OW_E2E_PROBE=1');
        }
        hook.applyActiveTabGrant(hookGrant);
      }
      return hook[hookName](...hookArgs);
    },
    [name, args, grant ?? null] as [string, unknown[], ActiveTabGrant | null],
  );
}

/** Current browsing-log row count through the real DASHBOARD_SQLITE route. */
async function recordCount(client: DashboardSqliteClient): Promise<number> {
  const res = await client.dashboardMsg({ subtype: 'get_count' });
  const raw = (res as { data?: unknown; count?: unknown; total?: unknown })?.data
    ?? (res as { count?: unknown })?.count
    ?? (res as { total?: unknown })?.total
    ?? 0;
  return Number(raw) || 0;
}

/**
 * Merge-patch the settings the way the dashboard does (chrome.storage.local
 * 'settings'), from the SW so the change is visible to the recording cache's
 * storage.onChanged invalidation before the next read.
 */
async function seedSettings(context: BrowserContext, patch: Record<string, unknown>): Promise<void> {
  const sw = await liveServiceWorker(context);
  await sw.evaluate(async (p) => {
    const got = await chrome.storage.local.get('settings');
    const current = got.settings && typeof got.settings === 'object' ? got.settings : {};
    await chrome.storage.local.set({ settings: { ...current, ...p } });
  }, patch);
}

/** AI mock first slot, so MANUAL_RECORD's summary step answers on the fixture server. */
async function seedAiMockSettings(context: BrowserContext): Promise<void> {
  await seedSettings(context, {
    ai_provider_priority_list: [{ provider: 'lm-studio', model: 'e2e-mock-model' }],
    lm_studio_base_url: `http://127.0.0.1:${fixturePort}/v1`,
    lm_studio_model: 'e2e-mock-model',
  });
}

/**
 * Withdraw consent the way the UI does: remove the signed consent record
 * (never forge one) so the next gate read sees no consent.
 */
async function withdrawConsent(context: BrowserContext): Promise<void> {
  const sw = await liveServiceWorker(context);
  await sw.evaluate(async () => {
    await chrome.storage.local.remove(['privacy_consent', 'privacy_consent_version']);
  });
}

/** Pending page URLs, read through the SW (the owner of the pending store). */
async function readPendingUrls(context: BrowserContext): Promise<string[]> {
  const sw = await liveServiceWorker(context);
  return sw.evaluate(async (key) => {
    const got = await chrome.storage.local.get(key);
    const pages = got[key];
    return Array.isArray(pages) ? pages.map((p: { url?: string }) => p.url ?? '') : [];
  }, PENDING_PAGES_KEY);
}

/**
 * Capture privacy-confirm notification ids at the single notification write
 * point. The id is the privacy-confirm-prefixed base64 of the URL produced by
 * the real flow, so the patch records what the pipeline actually created.
 */
async function capturePrivacyConfirmIds(context: BrowserContext): Promise<void> {
  const sw = await liveServiceWorker(context);
  await sw.evaluate(() => {
    const g = globalThis as { __owPrivacyConfirmIds?: string[] };
    if (g.__owPrivacyConfirmIds) return;
    g.__owPrivacyConfirmIds = [];
    const original = chrome.notifications.create.bind(chrome.notifications);
    chrome.notifications.create = ((...args: unknown[]) => {
      if (typeof args[0] === 'string' && args[0].startsWith('privacy-confirm-')) {
        g.__owPrivacyConfirmIds!.push(args[0]);
      }
      return (original as unknown as (...a: unknown[]) => unknown)(...args);
    }) as typeof chrome.notifications.create;
  });
}

async function readPrivacyConfirmIds(context: BrowserContext): Promise<string[]> {
  const sw = await liveServiceWorker(context);
  return sw.evaluate(
    () => (globalThis as { __owPrivacyConfirmIds?: string[] }).__owPrivacyConfirmIds ?? [],
  );
}

/**
 * The active tab's id as the service worker itself sees it (real chrome.tabs
 * data). The url/title are NOT here: without the "tabs" permission
 * chrome.tabs.query omits them, and in production they come from the
 * activeTab grant Chrome attaches to the user's invocation instead.
 */
async function activeTabIdFromSw(context: BrowserContext): Promise<number> {
  const sw = await liveServiceWorker(context);
  const id = await sw.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab?.id ?? null;
  });
  expect(id, 'active tab must exist').not.toBeNull();
  return id as number;
}

/**
 * Shared setup for the active-tab manual routes: consent + AI mock on,
 * content script injected and initialized (probe init is a condition wait,
 * not a sleep), options page open for the DASHBOARD_SQLITE client, and test
 * page navigated LAST so it is the tab chrome.tabs.query reports as active.
 * Returns the grant stand-in (built around the real active tab id) for the
 * test to hand to invokeHook, so the grant application and the handler
 * invocation happen in one service-worker evaluate.
 *
 * The page is never scrolled: the visit report needs stay + 50% scroll, so
 * skipping the scroll keeps the automatic VALID_VISIT out of the picture and
 * a count increase can only come from the manual handler under test.
 */
async function setupManualRoute(
  context: BrowserContext,
  extensionId: string,
): Promise<{
  page: Page;
  optionsPage: Page;
  client: DashboardSqliteClient;
  before: number;
  grant: ActiveTabGrant;
}> {
  await seedPrivacyConsent(context);
  await seedAiMockSettings(context);
  await enableE2EProbe(context);

  const optionsPage = await openOptionsPage(context, extensionId);
  const client = createDashboardSqliteClient(optionsPage);
  const before = await recordCount(client);

  const page = await context.newPage();
  await page.goto(MANUAL_PAGE_URL);
  // Probe init = extractor injected and ready to answer GET_CONTENT.
  await waitForE2EProbeInit(context);
  // bringToFront is a no-op in some headless builds; tab-creation order above
  // is what actually makes the test page the active tab.
  await page.bringToFront().catch(() => undefined);

  const activeTabId = await activeTabIdFromSw(context);
  const grant: ActiveTabGrant = {
    id: activeTabId,
    url: MANUAL_PAGE_URL,
    title: (await page.title()) || MANUAL_PAGE_URL,
  };

  return { page, optionsPage, client, before, grant };
}

test.describe('Manual entry routes through the deployed SW wiring @extension', () => {
  // Headroom for CI cold starts: setup rides the probe-init condition wait
  // (up to 30s when degraded) and the record polls run up to 20s, so a
  // slow-but-healthy run can press against the 60s project default. The
  // privacy-confirm test below overrides this with its own larger budget.
  test.setTimeout(120_000);

  test('omnibox input-entered records the active tab', async ({ context, extensionId }) => {
    const { page, optionsPage, client, before, grant } = await setupManualRoute(context, extensionId);

    await invokeHook(context, 'omniboxInput', ['y'], grant);

    await expect
      .poll(() => recordCount(client), { timeout: 20_000, intervals: [500] })
      .toBeGreaterThan(before);
    await page.close();
    await optionsPage.close();
  });

  test('keyboard command records the active tab', async ({ context, extensionId }) => {
    const { page, optionsPage, client, before, grant } = await setupManualRoute(context, extensionId);

    await invokeHook(context, 'keyboardCommand', [RECORD_COMMAND], grant);

    await expect
      .poll(() => recordCount(client), { timeout: 20_000, intervals: [500] })
      .toBeGreaterThan(before);
    await page.close();
    await optionsPage.close();
  });

  test('unknown keyboard command is ignored', async ({ context, extensionId }) => {
    const { page, optionsPage, client, before, grant } = await setupManualRoute(context, extensionId);

    // A real invocation would carry the grant; the unknown command is
    // dropped before the grant seam is ever read.
    await invokeHook(context, 'keyboardCommand', ['some-other-command'], grant);

    // The handler resolves without recording; the settled read needs no window.
    expect(await recordCount(client)).toBe(before);
    await page.close();
    await optionsPage.close();
  });

  test('context menu click records the target tab', async ({ context, extensionId }) => {
    const { page, optionsPage, client, before, grant } = await setupManualRoute(context, extensionId);

    // Chrome hands the click handler the tab object of the clicked page (the
    // activeTab grant is what makes url/title visible on it); the harness
    // composes that shape around the setup grant's real active tab id.
    await invokeHook(
      context,
      'contextClick',
      [
        { menuItemId: MANUAL_RECORD_MENU_ID },
        {
          id: grant.id,
          url: grant.url,
          ...(grant.title !== undefined ? { title: grant.title } : {}),
        },
      ],
    );

    await expect
      .poll(() => recordCount(client), { timeout: 20_000, intervals: [500] })
      .toBeGreaterThan(before);
    await page.close();
    await optionsPage.close();
  });

  test('insecure active tab URL is skipped', async ({ context, extensionId }) => {
    const { page, optionsPage, client, before, grant } = await setupManualRoute(context, extensionId);

    // The grant stands in for what Chrome would supply; about:blank is not
    // http(s), so the deployed secure-URL gate must skip without recording.
    // Applied in the same evaluate as the invocation (see invokeHook).
    await invokeHook(context, 'keyboardCommand', [RECORD_COMMAND], {
      id: grant.id,
      url: 'about:blank',
    });

    expect(await recordCount(client)).toBe(before);
    await page.close();
    await optionsPage.close();
  });

  test('privacy-confirm Save records once and honors consent transitions', async ({
    context,
    extensionId,
  }) => {
    test.setTimeout(150_000);
    await seedPrivacyConsent(context);
    await seedAiMockSettings(context);
    await seedSettings(context, { auto_save_privacy_behavior: 'confirm' });
    await capturePrivacyConfirmIds(context);

    const optionsPage = await openOptionsPage(context, extensionId);
    const client = createDashboardSqliteClient(optionsPage);
    const before = await recordCount(client);

    // A Cache-Control: private page flips the real webRequest-header privacy
    // verdict: the pipeline holds the record (pending page) and raises the
    // confirm notification. The visit needs the real stay threshold (~5s) and
    // 50%+ scroll, so poll for the notification instead of sleeping.
    const page = await context.newPage();
    await page.goto(PRIVATE_PAGE_URL);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.7));

    let confirmId = '';
    await expect
      .poll(
        async () => {
          // Re-apply the capture patch inside the poll: the patch and the
          // captured ids both live on the SW global, which an MV3 restart
          // wipes, so a restart since setup must not blind the capture.
          await capturePrivacyConfirmIds(context);
          const ids = await readPrivacyConfirmIds(context);
          confirmId = ids[ids.length - 1] ?? '';
          return confirmId;
        },
        { timeout: 45_000, intervals: [500] },
      )
      .not.toBe('');

    // Withdrawn consent: Save must be refused with the registry-wide
    // `privacy_consent_required` rejection, and the pending page must
    // survive so re-consenting lets the user retry (PBI 2026-10-18-04).
    await withdrawConsent(context);
    await invokeHook(context, 'notificationButtonClicked', [confirmId, 0]);
    expect(await recordCount(client)).toBe(before);
    expect((await readPendingUrls(context)).some((u) => u.includes(PRIVATE_PAGE_PATH))).toBe(true);

    // Re-consent: the SAME notification id now records the surviving pending
    // page (notification-confirm rides force=true) and consumes the pending.
    await seedPrivacyConsent(context);
    await invokeHook(context, 'notificationButtonClicked', [confirmId, 0]);
    await expect
      .poll(() => recordCount(client), { timeout: 20_000, intervals: [500] })
      .toBeGreaterThan(before);
    const afterSave = await recordCount(client);
    expect((await readPendingUrls(context)).some((u) => u.includes(PRIVATE_PAGE_PATH))).toBe(false);

    // Duplicate Save click after the pending page was consumed: no record.
    await invokeHook(context, 'notificationButtonClicked', [confirmId, 0]);
    expect(await recordCount(client)).toBe(afterSave);

    await page.close();
    await optionsPage.close();
  });
});
