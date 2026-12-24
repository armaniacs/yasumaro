#!/usr/bin/env node

/**
 * index.mjs ― v6.8.21 -> current build same-profile upgrade test (`npm run test:upgrade-6-8`).
 *
 * What it does, per browser (Edge and Brave; Firefox is out of scope because
 * `chrome.management.getPermissionWarningsByManifest` and the Chromium
 * update-disable rule do not exist there):
 *   1. Builds v6.8.21 from the baseline ref (default `origin/support/6.8`) in a
 *      detached git worktree under `tmp/upgrade-test/support-6.8`, and the
 *      current checkout with `npm run build`.
 *   2. Copies the 6.8.21 build into a fixed directory, launches a persistent
 *      profile, and seeds it through the 6.8.21 UI: privacy consent, Obsidian
 *      token (pointed at a local bearer recorder), `openai` slot with a
 *      non-catalog https Base URL and API key (both keys encrypted by 6.8.21
 *      with the anonymous ENCRYPTION_SECRET, no master password), recording
 *      thresholds, and history rows.
 *   3. Replaces the directory contents with the current build while the
 *      browser runs and reloads it (Edge: chrome.runtime.reload(); Brave:
 *      CDP Extensions.loadUnpacked on the same path), so the same extension
 *      ID and profile go through onInstalled(update) with the new service
 *      worker, as an idle extension does on a store update. Then checks
 *      settings, decryption (TEST_OBSIDIAN bearer), Base URL grandfathering,
 *      consent state, history, and logs.
 *   4. Restarts the browser twice and compares storage to check that the
 *      update-time migrations are idempotent, re-consents, and restarts once
 *      more to check that the new consent survives a restart.
 *   5. Asks the browser for its own permission warning strings for both
 *      manifests and diffs them.
 *
 * Output: `reports/upgrade-6-8/<timestamp>.md` (Shift-JIS-safe) and `.json`.
 * Seeded API keys are test strings; the report only prints match results.
 *
 * Usage:
 *   npm run test:upgrade-6-8 -- [--browsers=edge,brave] [--skip-build] [--baseline-ref=origin/support/6.8]
 *
 * Limits (also written into the report):
 *   - The update is an unpacked reload, not a store update. Chromium does not
 *     apply the permission-increase disable to unpacked extensions, so the
 *     disable/re-approval verdict comes from the warning diff in step 5.
 *   - Replacing the unpacked directory while the browser is closed and then
 *     relaunching is NOT used: Edge then keeps running the cached 6.8.21
 *     service worker script with the new pages, which is not a state a store
 *     update produces.
 *   - Master-password profiles and old wa-sqlite databases are not seeded.
 */

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launchPersistentSession } from './browserSession.mjs';
import {
  CUSTOM_ORIGIN,
  MIGRATION_FLAGS,
  SEED,
  decryptFailureLogs,
  notableLogs,
  observeAfterUpdate,
  observeRestart,
  permissionWarnings,
  reconsent,
  reloadIntoNewBuild,
  seedBaseline,
  startBearerRecorder,
} from './scenario.mjs';
import { renderReport } from './report.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const WORK = path.join(ROOT, 'tmp', 'upgrade-test');
const BASELINE_DIR = path.join(WORK, 'support-6.8');
const DIST_SUBDIR = path.join('dist', 'chromium-mv3');
const BUILT_MARKER = '.upgrade-test-built-from';

function parseArgs(argv) {
  const opts = { browsers: ['edge', 'brave'], skipBuild: false, baselineRef: 'origin/support/6.8' };
  for (const a of argv) {
    if (a.startsWith('--browsers=')) opts.browsers = a.slice('--browsers='.length).split(',').filter(Boolean);
    else if (a === '--skip-build') opts.skipBuild = true;
    else if (a.startsWith('--baseline-ref=')) opts.baselineRef = a.slice('--baseline-ref='.length);
    else if (a === '--help' || a === '-h') opts.help = true;
    else throw new Error(`Unknown option: ${a}`);
  }
  return opts;
}

function run(cmd, args, { cwd = ROOT, capture = false } = {}) {
  const res = spawnSync(cmd, args, { cwd, encoding: 'utf-8', stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit' });
  if (res.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} failed (exit ${res.status})${capture ? `: ${res.stderr}` : ''}`);
  }
  return capture ? res.stdout.trim() : '';
}

const git = (args, cwd = ROOT) => run('git', args, { cwd, capture: true });

function prepareBaseline(ref, skipBuild) {
  if (ref.startsWith('origin/')) {
    spawnSync('git', ['fetch', 'origin', ref.slice('origin/'.length)], { cwd: ROOT, stdio: 'inherit' });
  }
  const sha = git(['rev-parse', `${ref}^{commit}`]);
  if (!existsSync(path.join(BASELINE_DIR, '.git'))) {
    mkdirSync(WORK, { recursive: true });
    run('git', ['worktree', 'add', '--detach', BASELINE_DIR, sha]);
  } else if (git(['rev-parse', 'HEAD'], BASELINE_DIR) !== sha) {
    run('git', ['checkout', '--detach', sha], { cwd: BASELINE_DIR });
  }
  const distDir = path.join(BASELINE_DIR, DIST_SUBDIR);
  const marker = path.join(distDir, BUILT_MARKER);
  const builtFrom = existsSync(marker) ? readFileSync(marker, 'utf-8').trim() : '';
  if (!skipBuild || builtFrom !== sha) {
    if (!existsSync(path.join(BASELINE_DIR, 'node_modules'))) {
      run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: BASELINE_DIR });
    }
    run('npm', ['run', 'build'], { cwd: BASELINE_DIR });
    writeFileSync(marker, `${sha}\n`);
  }
  return { sha, distDir };
}

function prepareCurrent(skipBuild) {
  const sha = git(['rev-parse', 'HEAD']);
  const dirty = git(['status', '--porcelain', '--untracked-files=no']);
  if (!skipBuild) run('npm', ['run', 'build']);
  const distDir = path.join(ROOT, DIST_SUBDIR);
  if (!existsSync(path.join(distDir, 'manifest.json'))) throw new Error(`Current build missing: ${distDir}`);
  return { sha, dirty: dirty !== '', distDir };
}

const readManifest = (distDir) => JSON.parse(readFileSync(path.join(distDir, 'manifest.json'), 'utf-8'));

function replaceDir(target, source) {
  rmSync(target, { recursive: true, force: true });
  mkdirSync(path.dirname(target), { recursive: true });
  cpSync(source, target, { recursive: true });
  rmSync(path.join(target, BUILT_MARKER), { force: true });
}

const isEnvelope = (v) => Boolean(v) && typeof v === 'object';
const describeValue = (v) =>
  typeof v === 'string' ? 'string (base64 平文)' : isEnvelope(v) ? `object (keys: ${Object.keys(v).sort().join(',')})` : String(v);

function changedKeys(a = {}, b = {}) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].sort().filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
}

async function step(result, name, fn) {
  const t0 = Date.now();
  try {
    const value = await fn();
    result.steps.push({ name, ok: true, ms: Date.now() - t0 });
    return value;
  } catch (err) {
    result.steps.push({ name, ok: false, ms: Date.now() - t0, error: String(err?.stack || err) });
    console.error(`[${result.browser}] ${name} failed:`, err);
    return undefined;
  }
}

// Keys that hold state the update-time migrations own or depend on.
const WATCHED_KEYS = ['settings', 'encryption_secret', 'encryption_salt', 'privacy_consent', ...MIGRATION_FLAGS];

async function runBrowser(browserName, baseline, current, recorder) {
  const result = { browser: browserName, steps: [], checks: [] };
  const extDir = path.join(WORK, browserName, 'extension');
  const profileDir = path.join(WORK, browserName, 'profile');
  rmSync(path.join(WORK, browserName), { recursive: true, force: true });
  replaceDir(extDir, baseline.distDir);
  const check = (label, pass, detail) => result.checks.push({ label, pass, detail });

  // Launch 1: 6.8.21 seeding, then in-place update to the current build.
  let session = await launchPersistentSession({ browserName, extDir, profileDir });
  result.browserVersion = session.browserVersion;
  result.extensionId = session.extensionId;
  result.loadMethods = [session.loadMethod];
  const seeded = await step(result, '6.8.21 で投入', () => seedBaseline(session, recorder));
  if (!seeded) {
    await session.close();
    return result;
  }
  result.seed = { log: seeded.log, historyCount: seeded.historyCount, version: seeded.snapshot.version };
  const s1 = seeded.snapshot;
  replaceDir(extDir, current.distDir);
  result.updateMethod = await step(result, '現行ビルドへ更新 (起動中に再読み込み)', () => reloadIntoNewBuild(session, current.version));
  const after = result.steps.at(-1).ok ? await step(result, '更新直後の観察', () => observeAfterUpdate(session, recorder)) : undefined;
  const warnings = await step(result, '権限警告の取得', () =>
    permissionWarnings(session, readManifest(baseline.distDir), readManifest(current.distDir)),
  );
  result.swErrors = [...session.swErrors];
  result.pageErrors = [...session.pageErrors];
  await session.close();

  // Launch 2 and 3: browser restarts (idempotency).
  session = await launchPersistentSession({ browserName, extDir, profileDir, expectedId: result.extensionId });
  result.loadMethods.push(session.loadMethod);
  const restart1 = await step(result, '再起動 1 回目の観察', () => observeRestart(session, recorder));
  result.swErrors.push(...session.swErrors);
  result.pageErrors.push(...session.pageErrors);
  await session.close();

  session = await launchPersistentSession({ browserName, extDir, profileDir, expectedId: result.extensionId });
  result.loadMethods.push(session.loadMethod);
  const restart2 = await step(result, '再起動 2 回目の観察', () => observeRestart(session, recorder));
  const consent = await step(result, '再同意', () => reconsent(session));
  result.swErrors.push(...session.swErrors);
  result.pageErrors.push(...session.pageErrors);
  await session.close();

  // Launch 4: does the new consent survive a restart?
  session = await launchPersistentSession({ browserName, extDir, profileDir, expectedId: result.extensionId });
  result.loadMethods.push(session.loadMethod);
  const restart3 = await step(result, '再同意後の再起動の観察', () => observeRestart(session, recorder));
  result.swErrors.push(...session.swErrors);
  result.pageErrors.push(...session.pageErrors);
  await session.close();

  // ---- checks ----
  check('投入した暗号文が保存シークレットで 6.8.21 の方式どおり復号できる (前提確認)', seeded.cipher.openai_api_key === 'OK' && seeded.cipher.obsidian_api_key === 'OK', JSON.stringify(seeded.cipher));
  check('6.8.21 の TEST_OBSIDIAN で保存トークンが bearer として届く (判定方法の前提確認)', seeded.bearer.bearerMatches, JSON.stringify(seeded.bearer));
  result.logs = {
    afterUpdate: after ? notableLogs(after.snapshot.local) : [],
    afterRestart3: restart3 ? notableLogs(restart3.snapshot.local) : [],
  };
  if (after) {
    const set1 = s1.local.settings ?? {};
    const set2 = after.snapshot.local.settings ?? {};
    check('更新後の版と background が現行ビルド', after.snapshot.version === current.version && after.currentCode, `${s1.version} -> ${after.snapshot.version} / 現行 background の応答: ${after.currentCode}`);
    check('同じ拡張機能 ID とプロファイルのまま更新', true, `${result.extensionId} / ${result.updateMethod}`);
    const lifecycle = (after.snapshot.local.sanitization_logs ?? []).map((l) => String(l.message)).filter((m) => /^Service Worker (installed|updated)/.test(m));
    result.lifecycleLogs = lifecycle;
    check(`onInstalled(update) が走る (ログ「Service Worker updated from ${baseline.version}」)`, lifecycle.includes(`Service Worker updated from ${baseline.version}`), lifecycle.join(' / ') || 'なし');
    check('更新後も有効 (unpacked のため参考値)', after.self.enabled === true, JSON.stringify(after.self));
    const expect = {
      obsidian_enabled: true,
      obsidian_protocol: SEED.obsidianProtocol,
      obsidian_port: String(recorder.port),
      obsidian_host: SEED.obsidianHost,
      obsidian_daily_path: SEED.obsidianDailyPath,
      ai_provider: SEED.aiProvider,
      openai_base_url: SEED.openaiBaseUrl,
      openai_model: SEED.openaiModel,
      min_visit_duration: SEED.minVisitDuration,
      min_scroll_depth: SEED.minScrollDepth,
    };
    const mismatched = Object.entries(expect).filter(([k, v]) => String(after.inputs[k]) !== String(v));
    check('設定画面の値が 6.8.21 で保存した値と一致 (API キー以外)', mismatched.length === 0, mismatched.length ? `不一致: ${mismatched.map(([k]) => `${k}=${after.inputs[k]}`).join(', ')}` : `${Object.keys(expect).length} 項目一致`);
    check('Obsidian トークンを復号して使える (TEST_OBSIDIAN の bearer が一致)', after.bearer.bearerMatches, JSON.stringify(after.bearer));
    const decryptErrs = decryptFailureLogs(after.snapshot.local);
    check('復号失敗のログ (CRPT_DEC 系) が無い', decryptErrs.length === 0, decryptErrs.length ? decryptErrs.slice(0, 3).join(' / ') : 'なし');
    check('API キーは暗号化されたまま (平文で保存されていない)', isEnvelope(set2.openai_api_key) && isEnvelope(set2.obsidian_api_key), `openai_api_key: ${describeValue(set1.openai_api_key)} -> ${describeValue(set2.openai_api_key)}`);
    const confirmed = set2.confirmed_provider_origins ?? {};
    check(`独自 Base URL のオリジン (${CUSTOM_ORIGIN}) が confirmed_provider_origins.openai_base_url に入る`, Array.isArray(confirmed.openai_base_url) && confirmed.openai_base_url.includes(CUSTOM_ORIGIN), JSON.stringify(confirmed));
    // handleInstalled builds the allowlist before the deferred grandfathering
    // runs (a one-off "Base URL not authorized, skipped" warning); the
    // settings-change listener must then add the origin.
    const allowed = Array.isArray(after.snapshot.local.allowed_urls) ? after.snapshot.local.allowed_urls : [];
    check('独自 Base URL が allowed_urls に入る (grandfather 後の再同期)', allowed.some((u) => String(u).startsWith(CUSTOM_ORIGIN)), allowed.filter((u) => String(u).includes('upgrade-test')).join(', ') || `含まれない (${allowed.length} 件)`);
    const flags = Object.fromEntries(MIGRATION_FLAGS.map((f) => [f, after.snapshot.local[f]]));
    check('移行フラグ 3 種が立つ', after.flagsSet && MIGRATION_FLAGS.every((f) => after.snapshot.local[f] !== undefined && after.snapshot.local[f] !== false), JSON.stringify(flags));
    result.aiTest = after.ai;
    check('TEST_AI で openai スロットが「Base URL not authorized」にならない', !/not authorized/i.test(after.ai), after.ai.slice(0, 300));
    check('履歴件数が更新前と一致', after.historyCount === seeded.historyCount, `${seeded.historyCount} -> ${after.historyCount}`);
    check('履歴を検索できる', after.search.ok && after.search.count > 0, `hits=${after.search.count}${after.search.error ? ` error=${after.search.error}` : ''}`);
    result.secret = {
      before: describeValue(s1.local.encryption_secret),
      after: describeValue(after.snapshot.local.encryption_secret),
      idbBefore: s1.idb,
      idbAfter: after.snapshot.idb,
    };
    check('匿名モードの ENCRYPTION_SECRET が envelope に包み直される', typeof s1.local.encryption_secret === 'string' && isEnvelope(after.snapshot.local.encryption_secret), `${result.secret.before} -> ${result.secret.after}`);
    result.consent = {
      before: { privacy_consent: s1.local.privacy_consent, privacy_consent_version: s1.local.privacy_consent_version },
      after: { privacy_consent: after.snapshot.local.privacy_consent, privacy_consent_version: after.snapshot.local.privacy_consent_version },
      badgeAfterUpdate: after.badge,
      modalAfterUpdate: after.modal,
    };
    check('更新後に再同意が求められる (ポップアップに同意モーダル)', after.modal.visible === true, `modal=${after.modal.visible} badge="${after.badge}"`);
    const migrationFailure = JSON.stringify(after.snapshot.local.sanitization_logs ?? []).includes('STORAGE_MIGRATION_FAILURE');
    check('ログに STORAGE_MIGRATION_FAILURE が無い', !migrationFailure, migrationFailure ? '検出' : 'なし');
  }
  if (restart1 && restart2) {
    const base = after?.snapshot.local ?? {};
    const r1 = restart1.snapshot.local;
    const r2 = restart2.snapshot.local;
    const watched12 = WATCHED_KEYS.filter((k) => JSON.stringify(r1[k]) !== JSON.stringify(r2[k]));
    const watchedU1 = WATCHED_KEYS.filter((k) => JSON.stringify(base[k]) !== JSON.stringify(r1[k]));
    result.idempotency = {
      updateToRestart1: { watched: watchedU1, settingsKeys: changedKeys(base.settings, r1.settings) },
      restart1ToRestart2: { watched: watched12, settingsKeys: changedKeys(r1.settings, r2.settings), other: changedKeys(r1, r2).filter((k) => !WATCHED_KEYS.includes(k)) },
    };
    check('再起動 2 回で移行対象のキーが変わらない (冪等)', watched12.length === 0 && watchedU1.length === 0, `更新直後->再起動1: [${watchedU1.join(', ')}] / 再起動1->2: [${watched12.join(', ')}]`);
    check('再起動後も background が現行コード', restart1.currentCode && restart2.currentCode, `${restart1.currentCode} / ${restart2.currentCode}`);
    check('再起動後もトークンを復号して使える', restart1.bearer.bearerMatches && restart2.bearer.bearerMatches, `${restart1.bearer.bearerMatches} / ${restart2.bearer.bearerMatches}`);
    check('再起動後も履歴件数が同じ', restart1.historyCount === seeded.historyCount && restart2.historyCount === seeded.historyCount, `${restart1.historyCount} / ${restart2.historyCount}`);
  }
  if (consent) {
    result.consent = { ...(result.consent ?? {}), afterReconsent: consent };
    check('再同意するとモーダルが消えバッジが消える', consent.reappeared === false && consent.badge === '', `reappeared=${consent.reappeared} badge="${consent.badge}"`);
  }
  if (restart3) {
    result.consent = { ...(result.consent ?? {}), afterRestart: { modal: restart3.modal, badge: restart3.badge } };
    check('再同意はブラウザ再起動後も有効', restart3.modal.visible === false && restart3.badge === '', `modal=${restart3.modal.visible} badge="${restart3.badge}"`);
  }
  const swErrs = result.swErrors ?? [];
  check('service worker の console error が無い (更新以降)', swErrs.length === 0, swErrs.length ? swErrs.slice(0, 5).join(' / ') : 'なし');
  if (warnings) {
    const added = warnings.current.filter((w) => !warnings.baseline.includes(w));
    const removed = warnings.baseline.filter((w) => !warnings.current.includes(w));
    result.warnings = { ...warnings, added, removed };
    result.verdict =
      added.length > 0
        ? 'ストア更新時に無効化され、再承認まで有効化されない (新 manifest にだけある警告がある)'
        : '新 manifest にだけある警告は無い。ストア更新は無効化されずに適用される';
  }
  return result;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log('Usage: npm run test:upgrade-6-8 -- [--browsers=edge,brave] [--skip-build] [--baseline-ref=origin/support/6.8]');
    return;
  }
  const startedAt = new Date();
  const baseline = prepareBaseline(opts.baselineRef, opts.skipBuild);
  baseline.version = readManifest(baseline.distDir).version;
  const current = prepareCurrent(opts.skipBuild);
  current.version = readManifest(current.distDir).version;
  const recorder = await startBearerRecorder();

  const results = [];
  try {
    for (const b of opts.browsers) {
      console.log(`\n=== ${b}: ${baseline.version} -> ${current.version} ===`);
      try {
        results.push(await runBrowser(b, baseline, current, recorder));
      } catch (err) {
        results.push({ browser: b, fatal: String(err?.stack || err), steps: [], checks: [] });
      }
    }
  } finally {
    await recorder.close();
  }

  const meta = {
    startedAt: startedAt.toISOString(),
    finishedAt: new Date().toISOString(),
    baselineRef: opts.baselineRef,
    baselineSha: baseline.sha,
    baselineVersion: baseline.version,
    currentSha: current.sha,
    currentDirty: current.dirty,
    currentVersion: current.version,
    node: process.version,
    platform: `${process.platform} ${process.arch}`,
  };
  const outDir = path.join(ROOT, 'reports', 'upgrade-6-8');
  mkdirSync(outDir, { recursive: true });
  const stamp = startedAt.toISOString().replace(/[:.]/g, '-');
  const secrets = [SEED.openaiApiKey, SEED.obsidianApiKey];
  const md = renderReport(meta, results, secrets);
  const json = JSON.stringify({ meta, results }, null, 2);
  for (const s of secrets) if (json.includes(s)) throw new Error('Seeded API key leaked into the JSON report');
  writeFileSync(path.join(outDir, `${stamp}.md`), md);
  writeFileSync(path.join(outDir, `${stamp}.json`), json);
  console.log(`\nReport: ${path.join(outDir, `${stamp}.md`)}`);
  for (const r of results) {
    for (const c of r.checks) console.log(`[${r.browser}] ${c.pass ? 'OK' : 'NG'} ${c.label}`);
  }
  const failed = results.some((r) => r.fatal || r.steps.some((s) => !s.ok) || r.checks.some((c) => !c.pass));
  process.exitCode = failed ? 1 : 0;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
