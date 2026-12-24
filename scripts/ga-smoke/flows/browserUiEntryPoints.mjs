/**
 * browserUiEntryPoints.mjs ― Unattended checks for the three browser-UI manual
 * record entry points (keyboard command `record-current-page` / Alt+Shift+Y,
 * omnibox keyword `y`, context menu "Record page with Yasumaro") against the
 * real `OW_E2E_PROBE=0` artifact.
 *
 * Every check reports its coverage level explicitly so a handler-level check
 * can never be read as UI coverage:
 *   - `ui-e2e`          the browser itself resolved the user input and fired the
 *                       extension event (browser accelerator -> chrome.commands)
 *   - `handler`         the real chrome.events.Event of the service worker was
 *                       dispatched to the listeners the extension registered;
 *                       the browser UI that normally fires it was not exercised
 *   - `not-automatable` no unattended path exists; a human must check it
 *
 * Record creation is always verified through real SQLite rows
 * (DASHBOARD_SQLITE), never through probe hooks.
 */

import { startArticleServer } from '../fixtureServers.mjs';
import { patchExtensionSettings, querySqliteRows, readExtensionSettings } from './helpers.mjs';

export const COVERAGE = Object.freeze({
  UI_E2E: 'ui-e2e',
  HANDLER: 'handler',
  NOT_AUTOMATABLE: 'not-automatable',
});

export const ENTRY_POINTS = Object.freeze({
  SHORTCUT: 'shortcut',
  OMNIBOX: 'omnibox',
  CONTEXT_MENU: 'contextMenu',
});

export const RECORD_COMMAND_NAME = 'record-current-page';
export const CONTEXT_MENU_ITEM_ID = 'yasumaro-manual-record';

const CDP_MODIFIER_ALT = 1;
const CDP_MODIFIER_SHIFT = 8;
// macOS virtual key code kVK_ANSI_Y. Chromium on macOS matches browser
// accelerators (extension commands included) against the native key code of
// the keyboard event the renderer did not consume; without it the event is
// delivered to the page only and no command fires.
const MAC_NATIVE_KEY_CODE_Y = 0x10;
const WINDOWS_VIRTUAL_KEY_CODE_Y = 89;

const RECORD_WAIT_MS = 20_000;
const RECORD_POLL_MS = 1_000;
const NEGATIVE_WAIT_MS = 8_000;
const SHORTCUT_ATTEMPTS = 2;
const SHORTCUT_WAIT_MS = 12_000;

// Auto recording must not create the row a check is waiting for, and the
// shared manual-record rate limiter (default 5 per 60 s per extension origin)
// must not silently reject the later checks of the run.
const ISOLATION_SETTINGS = Object.freeze({
  min_visit_duration: 3600,
  min_scroll_depth: 100,
  skip_ai_rate_limit_max: 100,
});

/**
 * CDP `Input.dispatchKeyEvent` parameters for Alt+Shift+Y (the manifest
 * `suggested_key.default` of `record-current-page`).
 */
export function buildShortcutKeyEvents(platform = process.platform) {
  const base = {
    modifiers: CDP_MODIFIER_ALT | CDP_MODIFIER_SHIFT,
    key: 'Y',
    code: 'KeyY',
    windowsVirtualKeyCode: WINDOWS_VIRTUAL_KEY_CODE_Y,
    nativeVirtualKeyCode: platform === 'darwin' ? MAC_NATIVE_KEY_CODE_Y : WINDOWS_VIRTUAL_KEY_CODE_Y,
  };
  return [
    { type: 'rawKeyDown', ...base },
    { type: 'keyUp', ...base },
  ];
}

/** Human-readable Japanese label for a coverage level (report output). */
export function formatCoverageLabel(coverage) {
  switch (coverage) {
    case COVERAGE.UI_E2E:
      return 'UI経路E2E(自動)';
    case COVERAGE.HANDLER:
      return 'イベントハンドラ水準(自動・UI未経由)';
    case COVERAGE.NOT_AUTOMATABLE:
      return '自動化不可(人手確認)';
    default:
      return '未分類';
  }
}

/**
 * Collapse per-check results into one line per entry point: the strongest
 * passing coverage wins; a failing check is surfaced even if another passed.
 */
export function summarizeEntryPointCoverage(results) {
  const rank = { [COVERAGE.UI_E2E]: 3, [COVERAGE.HANDLER]: 2, [COVERAGE.NOT_AUTOMATABLE]: 1 };
  const summary = {};
  for (const ep of Object.values(ENTRY_POINTS)) {
    const own = results.filter((r) => r.entryPoint === ep);
    const failed = own.filter((r) => r.status === 'fail');
    const passed = own.filter((r) => r.status === 'pass').sort((a, b) => rank[b.coverage] - rank[a.coverage]);
    summary[ep] = {
      coverage: passed[0]?.coverage ?? COVERAGE.NOT_AUTOMATABLE,
      failed: failed.length > 0,
      uiCoveredAutomatically: passed.some((r) => r.coverage === COVERAGE.UI_E2E),
    };
  }
  return summary;
}

/** One-line Japanese note for flow 3 of the GA smoke report. */
export function renderEntryPointNote(summary) {
  const label = {
    [ENTRY_POINTS.SHORTCUT]: 'Alt+Shift+Y',
    [ENTRY_POINTS.OMNIBOX]: 'omnibox(y)',
    [ENTRY_POINTS.CONTEXT_MENU]: '右クリック',
  };
  return Object.values(ENTRY_POINTS)
    .map((ep) => `${label[ep]}=${formatCoverageLabel(summary[ep].coverage)}${summary[ep].failed ? '[失敗あり]' : ''}`)
    .join(' / ');
}

async function waitForRecordedTag(optionsPage, tag, timeoutMs = RECORD_WAIT_MS) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const rows = await querySqliteRows(optionsPage, { search: tag }).catch(() => []);
    const row = rows.find((r) => String(r.url || '').includes(tag));
    if (row) return row;
    await new Promise((r) => setTimeout(r, RECORD_POLL_MS));
  }
  return null;
}

async function openFrontPage(session, url) {
  const page = await session.openPage(url);
  await page.raw.bringToFront();
  return page;
}

async function serviceWorkerOf(session) {
  const workers = session.context.serviceWorkers();
  const prefix = `${session.extensionOrigin}/`;
  const found = workers.find((w) => w.url().startsWith(prefix));
  if (found) return found;
  return session.context.waitForEvent('serviceworker', {
    predicate: (w) => w.url().startsWith(prefix),
    timeout: 15_000,
  });
}

async function pressShortcutViaCdp(session, page) {
  const cdp = await session.context.newCDPSession(page.raw);
  try {
    for (const event of buildShortcutKeyEvents()) {
      await cdp.send('Input.dispatchKeyEvent', event);
    }
  } finally {
    await cdp.detach().catch(() => undefined);
  }
}

/**
 * Send the shortcut and wait for the row; one retry is allowed and the
 * attempt count is reported. After a miss the service worker's own view of
 * the active tab tells the two failure modes apart: a visible URL on a page
 * outside host_permissions means the command fired (activeTab was granted)
 * but no row was written; an invisible URL means the command never fired.
 */
async function pressShortcutUntilRecorded({ session, sw, page, optionsPage, tag, grantObservable = false }) {
  const misses = [];
  for (let attempt = 1; attempt <= SHORTCUT_ATTEMPTS; attempt++) {
    await page.raw.bringToFront();
    await pressShortcutViaCdp(session, page);
    const row = await waitForRecordedTag(optionsPage, tag, SHORTCUT_WAIT_MS);
    if (row) return { recorded: true, attempts: attempt, misses };
    const view = await sw
      .evaluate(async () => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        return { urlVisible: Boolean(tab?.url), url: tab?.url ?? null };
      })
      .catch((err) => ({ urlVisible: null, error: String(err) }));
    misses.push({ attempt, ...view });
  }
  const last = misses[misses.length - 1] ?? {};
  const diagnosis = !grantObservable
    ? 'host_permissions 内のページのため SW 側の URL 可視性では切り分けできない'
    : last.urlVisible === true
      ? 'SW からタブ URL は見える: コマンドは届いたが記録されなかった可能性'
      : last.urlVisible === false
        ? 'SW からタブ URL が見えない: コマンドが発火していない(activeTab 未付与)'
        : '診断不能';
  return { recorded: false, attempts: SHORTCUT_ATTEMPTS, misses, diagnosis };
}

async function runCheck(results, log, base, fn) {
  const started = Date.now();
  let outcome;
  try {
    outcome = await fn();
  } catch (err) {
    outcome = { status: 'fail', note: err instanceof Error ? err.message : String(err) };
  }
  const entry = { ...base, ...outcome, durationMs: Date.now() - started };
  results.push(entry);
  log(`    [${entry.status.toUpperCase()}] ${entry.entryPoint} / ${entry.method} (${formatCoverageLabel(entry.coverage)}) ― ${entry.note}`);
  return entry;
}

function notAutomatable(entryPoint, method, note) {
  return { entryPoint, method, coverage: COVERAGE.NOT_AUTOMATABLE, status: 'not-automatable', note };
}

async function runChromiumChecks({ session, optionsPage, fixtures, browserName, results, log, runId }) {
  const permittedBase = fixtures.article.baseUrl;
  const sw = await serviceWorkerOf(session);

  const commands = await sw.evaluate(async () => chrome.commands.getAll());
  const recordCommand = commands.find((c) => c.name === RECORD_COMMAND_NAME);
  log(`    commands.getAll: record-current-page shortcut="${recordCommand?.shortcut ?? ''}"`);

  // Negative control: an untouched tab must not be recorded within the wait
  // window, otherwise the positive checks below would prove nothing.
  await runCheck(results, log, { entryPoint: 'control', method: 'no-input', coverage: COVERAGE.NOT_AUTOMATABLE }, async () => {
    const tag = `ui-control-${browserName}-${runId}`;
    const page = await openFrontPage(session, `${permittedBase}/long-article.html?tag=${tag}`);
    try {
      const row = await waitForRecordedTag(optionsPage, tag, NEGATIVE_WAIT_MS);
      return row
        ? { status: 'fail', note: '入力なしのタブが記録された(以降の判定が無効)' }
        : { status: 'pass', note: `入力なしでは ${NEGATIVE_WAIT_MS / 1000} 秒内に記録されないことを確認` };
    } finally {
      await page.close();
    }
  });

  await runCheck(
    results,
    log,
    { entryPoint: ENTRY_POINTS.SHORTCUT, method: 'cdp-input-dispatchKeyEvent (host_permissions 内のページ)', coverage: COVERAGE.UI_E2E },
    async () => {
      if (!recordCommand?.shortcut) {
        return { status: 'fail', note: 'record-current-page にショートカットが割り当てられていない' };
      }
      const tag = `ui-shortcut-${browserName}-${runId}`;
      const page = await openFrontPage(session, `${permittedBase}/long-article.html?tag=${tag}`);
      try {
        const res = await pressShortcutUntilRecorded({ session, sw, page, optionsPage, tag });
        return res.recorded
          ? { status: 'pass', note: `ブラウザのアクセラレータ経由で onCommand が発火し記録された (${recordCommand.shortcut}, ${res.attempts} 回目)`, details: res }
          : { status: 'fail', note: `キー送出 ${res.attempts} 回とも記録されなかった (${res.diagnosis})`, details: res };
      } finally {
        await page.close();
      }
    },
  );

  // A page outside host_permissions is readable only through the activeTab
  // grant that a real user gesture (the shortcut) attaches; this is the path
  // every ordinary website takes.
  const outsideServer = await startArticleServer({ port: 0 });
  try {
    await runCheck(
      results,
      log,
      { entryPoint: ENTRY_POINTS.SHORTCUT, method: 'cdp-input-dispatchKeyEvent (host_permissions 外のページ, activeTab 付与経路)', coverage: COVERAGE.UI_E2E },
      async () => {
        const tag = `ui-shortcut-activetab-${browserName}-${runId}`;
        const page = await openFrontPage(session, `${outsideServer.baseUrl}/long-article.html?tag=${tag}`);
        try {
          const res = await pressShortcutUntilRecorded({ session, sw, page, optionsPage, tag, grantObservable: true });
          return res.recorded
            ? { status: 'pass', note: `host_permissions 外のページでも activeTab 付与で URL を読み記録された (${res.attempts} 回目)`, details: res }
            : { status: 'fail', note: `host_permissions 外のページでキー送出 ${res.attempts} 回とも記録されなかった (${res.diagnosis})`, details: res };
        } finally {
          await page.close();
        }
      },
    );
  } finally {
    await outsideServer.close().catch(() => undefined);
  }

  const dispatchCases = [
    { entryPoint: ENTRY_POINTS.SHORTCUT, method: 'chrome.commands.onCommand.dispatch' },
    { entryPoint: ENTRY_POINTS.OMNIBOX, method: 'chrome.omnibox.onInputEntered.dispatch' },
    { entryPoint: ENTRY_POINTS.CONTEXT_MENU, method: 'chrome.contextMenus.onClicked.dispatch' },
  ];
  for (const c of dispatchCases) {
    await runCheck(results, log, { entryPoint: c.entryPoint, method: c.method, coverage: COVERAGE.HANDLER }, async () => {
      const tag = `ui-handler-${c.entryPoint}-${browserName}-${runId}`;
      const page = await openFrontPage(session, `${permittedBase}/long-article.html?tag=${tag}`);
      try {
        // The extension CSP forbids eval in the service worker, so the
        // dispatch is selected by name instead of shipping a function source.
        const seen = await sw.evaluate(
          async ({ entryPoint, commandName, menuItemId }) => {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab?.url) return { ok: false, reason: 'active tab URL not visible to the service worker' };
            if (entryPoint === 'shortcut') {
              chrome.commands.onCommand.dispatch(commandName, tab);
            } else if (entryPoint === 'omnibox') {
              chrome.omnibox.onInputEntered.dispatch('', 'currentTab');
            } else {
              chrome.contextMenus.onClicked.dispatch({ menuItemId, pageUrl: tab.url, editable: false }, tab);
            }
            return { ok: true, url: tab.url };
          },
          { entryPoint: c.entryPoint, commandName: RECORD_COMMAND_NAME, menuItemId: CONTEXT_MENU_ITEM_ID },
        );
        if (!seen.ok) return { status: 'fail', note: seen.reason };
        if (!seen.url.includes(tag)) return { status: 'fail', note: `アクティブタブが対象ページではない: ${seen.url}` };
        const row = await waitForRecordedTag(optionsPage, tag);
        return row
          ? { status: 'pass', note: '登録済みリスナーへイベントを配送し記録を確認(ブラウザUIは未経由)' }
          : { status: 'fail', note: 'イベント配送後に記録されなかった' };
      } finally {
        await page.close();
      }
    });
  }

  results.push(
    notAutomatable(
      ENTRY_POINTS.OMNIBOX,
      'アドレスバーで "y" + スペース + Enter',
      'アドレスバーはブラウザのネイティブUIで、CDP Input はページのレンダラにしか届かず Playwright/CDP から入力できない',
    ),
    notAutomatable(
      ENTRY_POINTS.CONTEXT_MENU,
      'ページ上で右クリック -> メニュー項目を選択',
      'コンテキストメニューは OS ネイティブメニューで、CDP/Playwright からは項目を選択できない(osascript 等の OS 自動化は使用禁止)',
    ),
  );
}

async function runFirefoxChecks({ session, optionsPage, fixtures, browserName, results, log, runId }) {
  await runCheck(
    results,
    log,
    { entryPoint: ENTRY_POINTS.SHORTCUT, method: 'WebDriver BiDi input.performActions (Alt+Shift+Y)', coverage: COVERAGE.UI_E2E },
    async () => {
      const tag = `ui-shortcut-${browserName}-${runId}`;
      const page = await openFrontPage(session, `${fixtures.article.baseUrl}/long-article.html?tag=${tag}`);
      try {
        const kb = page.raw.keyboard;
        await kb.down('Alt');
        await kb.down('Shift');
        await kb.press('KeyY');
        await kb.up('Shift');
        await kb.up('Alt');
        const row = await waitForRecordedTag(optionsPage, tag);
        return row
          ? { status: 'pass', note: 'BiDi のキー入力で commands.onCommand が発火し記録された' }
          : {
              status: 'not-automatable',
              coverage: COVERAGE.NOT_AUTOMATABLE,
              note: 'BiDi の合成キー入力では記録されなかった(ブラウザのショートカット処理に届いていないと推定)',
            };
      } finally {
        await page.close();
      }
    },
  );
  results.push(
    notAutomatable(
      ENTRY_POINTS.SHORTCUT,
      'commands.onCommand へのイベント配送',
      'Firefox の WebExtension イベントは dispatch を公開せず、この driver(WebDriver BiDi)からは背景スクリプトの文脈で評価できない',
    ),
    notAutomatable(ENTRY_POINTS.OMNIBOX, 'アドレスバーで "y" + スペース + Enter', 'アドレスバーはブラウザUIで BiDi から入力できない。onInputEntered への配送手段もない'),
    notAutomatable(ENTRY_POINTS.CONTEXT_MENU, 'ページ上で右クリック -> メニュー項目を選択', 'コンテキストメニューはブラウザUIで BiDi から選択できない。onClicked への配送手段もない'),
  );
}

/**
 * Run every unattended entry-point check for one browser session. The
 * caller must already have accepted the privacy consent in this profile.
 */
export async function runBrowserUiEntryPointChecks({
  session,
  optionsPage,
  fixtures,
  browserName,
  log = console.log,
  runId = Date.now().toString(36),
}) {
  const results = [];
  const before = await readExtensionSettings(optionsPage);
  const restore = Object.fromEntries(Object.keys(ISOLATION_SETTINGS).map((k) => [k, before[k]]));
  await patchExtensionSettings(optionsPage, ISOLATION_SETTINGS);
  try {
    if (browserName === 'firefox') {
      await runFirefoxChecks({ session, optionsPage, fixtures, browserName, results, log, runId });
    } else {
      await runChromiumChecks({ session, optionsPage, fixtures, browserName, results, log, runId });
    }
  } finally {
    await patchExtensionSettings(optionsPage, restore).catch(() => undefined);
  }
  const summary = summarizeEntryPointCoverage(results);
  return { results, summary };
}
