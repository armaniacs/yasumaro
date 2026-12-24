/**
 * scenario.mjs ― Seed a v6.8.21 profile through its own UI, then read back the
 * state the current build produces from it.
 *
 * Seeding goes through the 6.8.21 pages (popup consent modal, dashboard save
 * button, DASHBOARD_SQLITE import) so the stored shape ― encrypted API keys,
 * the plain base64 anonymous ENCRYPTION_SECRET, the consent record ― is what
 * 6.8.21 itself writes, not a hand-made imitation.
 *
 * The dashboard never shows saved API keys again (password inputs stay empty
 * in both versions), so decryption is checked end to end instead: the
 * Obsidian slot points at a local recorder server, and TEST_OBSIDIAN makes
 * the service worker decrypt the stored token and send it as the bearer.
 */

import http from 'node:http';

/** Values seeded into the 6.8.21 profile and expected back after the update. */
export const SEED = Object.freeze({
  obsidianApiKey: 'upgrade-test-obsidian-token-0001',
  obsidianProtocol: 'http',
  obsidianHost: '127.0.0.1',
  obsidianDailyPath: 'upgrade-test/daily',
  aiProvider: 'openai',
  // Non-catalog, non-loopback https origin: 6.8.21 accepted it after the SSRF
  // check alone; the current build only accepts it once it is grandfathered.
  openaiBaseUrl: 'https://llm.upgrade-test.example.com/v1',
  openaiApiKey: 'sk-upgrade-test-openai-0123456789abcdef',
  openaiModel: 'upgrade-test-model',
  minVisitDuration: '7',
  minScrollDepth: '40',
  historyRows: 220,
});

export const CUSTOM_ORIGIN = new URL(SEED.openaiBaseUrl).origin;

export const MIGRATION_FLAGS = [
  'settings_migrated',
  'provider_loopback_origin_grandfather_done',
  'provider_custom_origin_grandfather_done',
];

// Obsidian ports both versions declare in host_permissions (plain http).
const RECORDER_PORTS = [27123, 27124, 1234, 11434];

async function pollUntil(fn, { timeoutMs = 20_000, intervalMs = 300, label }) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (e) {
      last = e;
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Timed out waiting for ${label}${last ? ` (${last.message})` : ''}`);
}

/**
 * Local stand-in for the Obsidian Local REST API that only records whether
 * the bearer token matched the seeded one (the token itself is never kept).
 */
export async function startBearerRecorder() {
  const requests = [];
  const server = http.createServer((req, res) => {
    const auth = req.headers.authorization || '';
    requests.push({
      method: req.method,
      path: (req.url || '/').split('?')[0],
      bearerPresent: auth.startsWith('Bearer ') && auth.length > 'Bearer '.length,
      bearerMatches: auth === `Bearer ${SEED.obsidianApiKey}`,
    });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ authenticated: true, ok: true, service: 'Obsidian Local REST API', versions: { self: '3.0.0' } }));
  });
  for (const port of RECORDER_PORTS) {
    const ok = await new Promise((resolve) => {
      server.once('error', () => resolve(false));
      server.listen(port, '127.0.0.1', () => resolve(true));
    });
    if (ok) {
      return {
        port,
        requests,
        clear() {
          requests.length = 0;
        },
        close: () => new Promise((r) => server.close(() => r())),
      };
    }
  }
  throw new Error(`No free loopback port for the Obsidian recorder among ${RECORDER_PORTS.join(', ')}`);
}

/** Full chrome.storage.local dump plus IndexedDB database names. */
export async function snapshotStorage(page) {
  return page.evaluate(async () => {
    const local = await chrome.storage.local.get(null);
    let idb = [];
    try {
      idb = ((await indexedDB.databases()) || []).map((d) => d.name).sort();
    } catch {
      idb = ['(indexedDB.databases unavailable)'];
    }
    return { local, idb, version: chrome.runtime.getManifest().version };
  });
}

function historyRows(count) {
  const base = Date.UTC(2026, 8, 1, 0, 0, 0);
  return Array.from({ length: count }, (_, i) => ({
    url: `https://history-${i % 20}.upgrade-test.example.org/article/${i}`,
    title: `Upgrade test article ${i}`,
    summary: `Summary ${i}`,
    tags: i % 3 === 0 ? 'upgrade,test' : null,
    created_at: base + i * 60_000,
    domain: `history-${i % 20}.upgrade-test.example.org`,
    visit_duration: 30 + i,
    scroll_ratio: 0.8,
    is_starred: i % 10 === 0 ? 1 : 0,
    is_deleted: 0,
  }));
}

const send = (page, message) => page.evaluate((m) => chrome.runtime.sendMessage(m), message);

export async function historyCount(page) {
  const res = await send(page, { type: 'DASHBOARD_SQLITE', protocolVersion: 1, payload: { subtype: 'get_count' } });
  return Number(res?.data ?? res?.count ?? res?.total ?? NaN);
}

export async function historySearchHits(page, text) {
  const res = await send(page, { type: 'DASHBOARD_SQLITE', protocolVersion: 1, payload: { subtype: 'search', text, query: text, limit: 50 } });
  const data = res?.data ?? res;
  const rows = Array.isArray(data?.rows) ? data.rows : Array.isArray(data) ? data : [];
  return { ok: res?.success !== false, count: rows.length, error: res?.success === false ? res.error : undefined };
}

/**
 * A message without protocolVersion is answered with `deprecated: true` by the
 * current router (graded version window) and without it by 6.8.21. This tells
 * which background code is actually running, independent of the manifest.
 */
export async function runningBackgroundIsCurrent(page) {
  const res = await send(page, { type: 'DASHBOARD_SQLITE', payload: { subtype: 'get_count' } });
  return res?.deprecated === true;
}

/** Make the service worker decrypt the stored Obsidian token and use it. */
export async function obsidianBearerCheck(page, recorder) {
  recorder.clear();
  const res = await send(page, { type: 'TEST_OBSIDIAN', protocolVersion: 1, payload: {} });
  const reqs = [...recorder.requests];
  return {
    requests: reqs.length,
    bearerPresent: reqs.some((r) => r.bearerPresent),
    bearerMatches: reqs.length > 0 && reqs.every((r) => r.bearerMatches),
    success: res?.obsidian?.success ?? null,
    message: String(res?.obsidian?.message ?? res?.error ?? '').slice(0, 200),
  };
}

/** TEST_AI result for the openai slot (custom Base URL); the host does not resolve. */
export async function aiConnectionCheck(page) {
  const res = await send(page, { type: 'TEST_AI', protocolVersion: 1 });
  return JSON.stringify(res?.ai ?? res ?? null).slice(0, 600);
}

export function decryptFailureLogs(local) {
  return (local.sanitization_logs || [])
    .filter((l) => /decrypt/i.test(String(l.message)) && l.type === 'ERROR')
    .map((l) => l.message);
}

/** Seed the 6.8.21 profile. Returns a log of what was done and observed. */
export async function seedBaseline(session, recorder) {
  const log = [];

  const popup = await session.openPage('popup.html');
  await popup.waitForSelector('#privacyConsentModal', { state: 'visible', timeout: 15_000 });
  await popup.check('#consentCheckbox');
  await popup.click('#acceptConsentBtn');
  await popup.waitForSelector('#privacyConsentModal', { state: 'hidden', timeout: 10_000 });
  // A user reaches the dashboard seconds after install; by then the 6.8.21
  // service worker has written the consent record and the anonymous secret.
  // Saving keys before that lets the page and the worker each generate a
  // secret (a fresh-install race inside 6.8.21), which is not the state an
  // upgrading user has, so wait for both first.
  await pollUntil(
    () =>
      popup.evaluate(() =>
        chrome.storage.local
          .get(['privacy_consent', 'encryption_salt', 'encryption_secret'])
          .then((r) => Boolean(r.privacy_consent && r.encryption_salt && r.encryption_secret)),
      ),
    { label: '6.8.21 consent record and anonymous secret', timeoutMs: 20_000 },
  );
  await popup.close();
  log.push('popup の同意モーダルでチェックして同意 (同意記録と匿名シークレットの保存を待つ)');

  const page = await session.openPage('options.html');
  await page.waitForSelector('#save', { state: 'attached', timeout: 20_000 });
  await pollUntil(() => page.evaluate(() => document.querySelectorAll('#aiProvider option').length > 0), {
    label: '6.8.21 dashboard AI provider list',
  });
  await page.evaluate(() => {
    for (const d of document.querySelectorAll('details')) d.open = true;
  });

  await page.locator('#obsidianEnabled').check({ force: true });
  await page.locator('#apiKey').fill(SEED.obsidianApiKey);
  await page.locator('#protocol').fill(SEED.obsidianProtocol);
  await page.locator('#port').fill(String(recorder.port));
  await page.locator('#obsidianHost').fill(SEED.obsidianHost);
  await page.locator('#dailyPath').fill(SEED.obsidianDailyPath);
  await page.locator('#aiProvider').selectOption(SEED.aiProvider);
  await page.locator('#openaiBaseUrl:visible').fill(SEED.openaiBaseUrl);
  await page.locator('#openaiApiKey:visible').fill(SEED.openaiApiKey);
  await page.locator('#openaiModel:visible').fill(SEED.openaiModel);
  await page.locator('#minVisitDuration').fill(SEED.minVisitDuration);
  await page.locator('#minScrollDepth').fill(SEED.minScrollDepth);
  await page.locator('#save').click();
  // Plain-http Obsidian opens 6.8.21's in-page confirm dialog before saving.
  const confirmBtn = page.locator('.confirm-dialog-overlay .confirm-dialog-btn-primary, .confirm-dialog-overlay .confirm-dialog-btn-danger');
  await confirmBtn.first().click({ timeout: 5000 }).catch(() => undefined);
  log.push(`dashboard で Obsidian (http://127.0.0.1:${recorder.port})・openai スロット (独自 Base URL と API キー)・記録条件を入力して保存`);

  const saved = await pollUntil(
    () =>
      page.evaluate((url) => {
        return chrome.storage.local.get('settings').then(({ settings }) =>
          settings && settings.openai_base_url === url && settings.openai_api_key && typeof settings.openai_api_key === 'object' && typeof settings.obsidian_api_key === 'object'
            ? settings
            : null,
        );
      }, SEED.openaiBaseUrl),
    { label: '6.8.21 settings save (openai_base_url + encrypted API keys)' },
  );
  log.push(`API キーは ${Object.keys(saved.openai_api_key).sort().join('/')} 形式で暗号化保存`);

  const tokenRes = await send(page, { type: 'DASHBOARD_SQLITE', payload: { subtype: 'create_confirm_token', action: 'import' } });
  const importRes = await send(page, {
    type: 'DASHBOARD_SQLITE',
    payload: { subtype: 'import', rows: historyRows(SEED.historyRows), confirmToken: tokenRes?.confirmToken },
  });
  const count = await historyCount(page);
  log.push(`履歴 import: inserted=${importRes?.inserted} / 件数 ${count}`);

  const cipher = await baselineCipherCheck(page);
  log.push(`保存された暗号文を 6.8.21 の方式 (base64 シークレットの UTF-8、PBKDF2 600,000 回、AES-GCM) で独立に復号: openai ${cipher.openai_api_key}、obsidian ${cipher.obsidian_api_key}`);

  const bearer = await obsidianBearerCheck(page, recorder);
  log.push(`6.8.21 の TEST_OBSIDIAN: 受信 ${bearer.requests} 件、bearer 一致 ${bearer.bearerMatches}`);

  const snapshot = await snapshotStorage(page);
  await page.close();
  return { log, snapshot, historyCount: count, bearer, cipher };
}

/**
 * Decrypt the stored API keys with plain WebCrypto the way 6.8.21 derives its
 * anonymous key, to prove the seeded ciphertext is consistent with the stored
 * secret before the update (so a later failure is the update's, not the seed's).
 */
async function baselineCipherCheck(page) {
  return page.evaluate(
    async ([expectOpenai, expectObsidian]) => {
      const local = await chrome.storage.local.get(null);
      const st = local.settings || {};
      const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(local.encryption_secret), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: b64(local.encryption_salt), iterations: 600000, hash: 'SHA-256' },
        base,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt'],
      );
      const out = {};
      for (const [field, expected] of [['openai_api_key', expectOpenai], ['obsidian_api_key', expectObsidian]]) {
        try {
          const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(st[field].iv) }, key, b64(st[field].ciphertext));
          out[field] = new TextDecoder().decode(pt) === expected ? 'OK' : 'mismatch';
        } catch (e) {
          out[field] = `fail (${e.name})`;
        }
      }
      return out;
    },
    [SEED.openaiApiKey, SEED.obsidianApiKey],
  );
}

/** Non-INFO log entries plus onInstalled lines, for the report timeline. */
export function notableLogs(local) {
  return (local.sanitization_logs || [])
    .filter((l) => l.type !== 'INFO' || /^Service Worker (installed|updated)/.test(String(l.message)))
    .map((l) => `${new Date(l.timestamp).toISOString().slice(11, 23)} ${l.type} ${l.message}`);
}

/**
 * Apply the update while the browser runs, the way a store update is applied
 * to an idle extension: the directory already holds the new build, and the
 * browser unloads 6.8.21 and loads it under the same ID.
 */
export async function reloadIntoNewBuild(session, expectedVersion) {
  const method = await session.reloadFromDisk();
  const newWorkerRunning = async () => {
    for (const sw of session.context.serviceWorkers()) {
      if (!sw.url().startsWith(`chrome-extension://${session.extensionId}/`)) continue;
      const v = await sw.evaluate(() => chrome.runtime.getManifest().version).catch(() => null);
      if (v === expectedVersion) return true;
    }
    return false;
  };
  try {
    await pollUntil(newWorkerRunning, { label: `service worker of ${expectedVersion}`, timeoutMs: 8000 });
  } catch {
    // A reloaded MV3 worker may stay idle until an extension page wakes it.
    const wake = await session.openPage('popup.html');
    await pollUntil(newWorkerRunning, { label: `service worker of ${expectedVersion} (after wake)`, timeoutMs: 15_000 });
    await wake.close();
  }
  return method;
}

/** Read the dashboard inputs bound to the given storage keys. */
async function readBoundInputs(page, keys) {
  return page.evaluate((ks) => {
    const out = {};
    for (const k of ks) {
      const els = [...document.querySelectorAll(`[data-storage-key="${k}"]`)];
      const withValue = els.find((e) => (e.type === 'checkbox' ? e.checked : e.value !== ''));
      const el = withValue ?? els[0];
      out[k] = el ? (el.type === 'checkbox' ? el.checked : el.value) : '(no element)';
    }
    return out;
  }, keys);
}

const NON_SECRET_KEYS = [
  'obsidian_enabled',
  'obsidian_protocol',
  'obsidian_port',
  'obsidian_host',
  'obsidian_daily_path',
  'ai_provider',
  'openai_base_url',
  'openai_model',
  'min_visit_duration',
  'min_scroll_depth',
];

async function openDashboardReady(session) {
  const page = await session.openPage('options.html');
  await pollUntil(
    () =>
      page.evaluate(() => {
        const el = document.querySelector('[data-storage-key="obsidian_host"]');
        return Boolean(el && el.value);
      }),
    { label: 'dashboard inputs populated', timeoutMs: 20_000 },
  );
  return page;
}

async function consentModalState(session) {
  const popup = await session.openPage('popup.html');
  let visible = false;
  try {
    await popup.waitForSelector('#privacyConsentModal', { state: 'visible', timeout: 6000 });
    visible = true;
  } catch {
    visible = false;
  }
  const title = visible ? await popup.evaluate(() => (document.querySelector('#privacyConsentTitle')?.textContent || '').trim()) : '';
  await popup.close();
  return { visible, title };
}

/**
 * Observe the profile right after the update. Opening the dashboard sends the
 * first runtime message, which runs the deferred migrations; the custom-origin
 * flag is the last one they write.
 */
export async function observeAfterUpdate(session, recorder) {
  const page = await openDashboardReady(session);
  const currentCode = await runningBackgroundIsCurrent(page);
  let flagsSet = true;
  try {
    await pollUntil(
      () => page.evaluate(() => chrome.storage.local.get('provider_custom_origin_grandfather_done').then((r) => r.provider_custom_origin_grandfather_done === true)),
      { label: 'deferred migrations (provider_custom_origin_grandfather_done)', timeoutMs: 20_000 },
    );
  } catch {
    flagsSet = false;
  }
  const inputs = await readBoundInputs(page, NON_SECRET_KEYS);
  const bearer = await obsidianBearerCheck(page, recorder);
  const ai = await aiConnectionCheck(page);
  const count = await historyCount(page);
  const search = await historySearchHits(page, 'Upgrade test article 1');
  const self = await page.evaluate(() => chrome.management.getSelf().then((s) => ({ enabled: s.enabled, version: s.version, installType: s.installType })));
  const badge = await page.evaluate(() => chrome.action.getBadgeText({}));
  const snapshot = await snapshotStorage(page);
  await page.close();
  const modal = await consentModalState(session);
  return { currentCode, flagsSet, inputs, bearer, ai, snapshot, historyCount: count, search, self, badge, modal };
}

/** Browser restart: open the dashboard (runs deferred migrations again) and snapshot. */
export async function observeRestart(session, recorder) {
  const page = await openDashboardReady(session);
  const currentCode = await runningBackgroundIsCurrent(page);
  // Give the deferred runner of this service-worker generation time to finish.
  await new Promise((r) => setTimeout(r, 3000));
  const bearer = await obsidianBearerCheck(page, recorder);
  const count = await historyCount(page);
  const badge = await page.evaluate(() => chrome.action.getBadgeText({}));
  const snapshot = await snapshotStorage(page);
  await page.close();
  const modal = await consentModalState(session);
  return { currentCode, bearer, historyCount: count, badge, snapshot, modal };
}

/** Accept the consent modal again in the current build and read the result. */
export async function reconsent(session) {
  const popup = await session.openPage('popup.html');
  await popup.waitForSelector('#privacyConsentModal', { state: 'visible', timeout: 10_000 });
  await popup.check('#consentCheckbox');
  await popup.click('#acceptConsentBtn');
  await popup.waitForSelector('#privacyConsentModal', { state: 'hidden', timeout: 10_000 });
  await popup.close();
  const modal = await consentModalState(session);
  const page = await session.openPage('options.html');
  const after = await page.evaluate(async () => ({
    consent: await chrome.storage.local.get(['privacy_consent', 'privacy_consent_version']),
    badge: await chrome.action.getBadgeText({}),
  }));
  await page.close();
  return { reappeared: modal.visible, ...after };
}

/** Permission warnings as the running browser words them, for both manifests. */
export async function permissionWarnings(session, baselineManifest, currentManifest) {
  const page = await session.openPage('options.html');
  const res = await page.evaluate(
    async ([a, b]) => ({
      uiLanguage: chrome.i18n.getUILanguage(),
      baseline: await chrome.management.getPermissionWarningsByManifest(a),
      current: await chrome.management.getPermissionWarningsByManifest(b),
    }),
    [JSON.stringify(baselineManifest), JSON.stringify(currentManifest)],
  );
  await page.close();
  return res;
}
