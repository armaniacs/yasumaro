#!/usr/bin/env node

/**
 * uiAutomation.mjs ― Unattended companion to `npm run smoke:ga` for the parts
 * flow 3 leaves PARTIAL without `--assisted`:
 *   1. Browser-UI manual record entry points (Alt+Shift+Y, omnibox `y`,
 *      context menu), each labelled with its coverage level
 *      (flows/browserUiEntryPoints.mjs)
 *   2. Popup keyboard accessibility (flows/popupKeyboardA11y.mjs, Chromium)
 *
 * Usage:
 *   node scripts/ga-smoke/uiAutomation.mjs [--browsers=edge,brave,firefox] [--skip-build]
 *
 * Writes reports/ga-smoke/ui-automation-<version>-<date>/report.{json,md}
 * with git SHA, browser versions and every check result. Exit code 1 when any
 * automated check fails (a `not-automatable` entry is not a failure).
 */

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildAndExtractArtifacts,
  collectEnvironmentMetadata,
  SUPPORTED_BROWSERS,
} from './buildAndVerifyArtifacts.mjs';
import { launchChromiumSmokeSession } from './drivers/chromiumDriver.mjs';
import { launchFirefoxSmokeSession } from './drivers/firefoxDriver.mjs';
import { startFixtureSuite } from './fixtureServers.mjs';
import {
  formatCoverageLabel,
  renderEntryPointNote,
  runBrowserUiEntryPointChecks,
} from './flows/browserUiEntryPoints.mjs';
import { waitForDashboardReady } from './flows/helpers.mjs';
import { runConsentDialogKeyboardChecks, runMainScreenKeyboardChecks } from './flows/popupKeyboardA11y.mjs';
import { sanitizeForShiftJisDocs } from './reporter.mjs';

const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '../..');

export const DEFAULT_UI_AUTOMATION_BROWSERS = ['edge', 'brave', 'firefox'];
const FIXTURE_PORT_WAIT_MS = 15 * 60_000;
const FIXTURE_PORT_POLL_MS = 10_000;

export function parseUiAutomationArgs(argv = process.argv.slice(2)) {
  const opts = { browsers: [...DEFAULT_UI_AUTOMATION_BROWSERS], skipBuild: false, help: false };
  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--skip-build') {
      opts.skipBuild = true;
    } else if (arg.startsWith('--browsers=')) {
      const list = arg
        .slice('--browsers='.length)
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (list.length === 0) throw new Error('--browsers requires at least one browser');
      for (const b of list) {
        if (!SUPPORTED_BROWSERS.includes(b)) {
          throw new Error(`Unknown browser "${b}". Supported: ${SUPPORTED_BROWSERS.join(', ')}`);
        }
      }
      opts.browsers = list;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return opts;
}

/** Status of one browser run: fail if any automated check failed. */
export function computeBrowserStatus({ entryPoints, a11y }) {
  const checks = [...(entryPoints?.results ?? []), ...(a11y ?? [])];
  return checks.some((c) => c.status === 'fail') ? 'fail' : 'pass';
}

export function renderUiAutomationMarkdown({ metadata, runs }) {
  const lines = [];
  lines.push(`# UI 自動化 smoke 結果 (v${metadata.extensionVersion}, ${metadata.gitSha})`);
  lines.push('');
  lines.push(`- 実行日時: ${metadata.timestamp}`);
  lines.push(`- OS: ${metadata.os} / Node: ${metadata.nodeVersion}`);
  lines.push('- 成果物: `OW_E2E_PROBE=0` の配布 ZIP を展開して読み込み(probe フック不使用)');
  lines.push('');
  for (const [browser, run] of Object.entries(runs)) {
    lines.push(`## ${browser} ${run.browserVersion ?? ''}`.trimEnd());
    lines.push('');
    if (run.error) {
      lines.push(`- 起動失敗: ${run.error}`);
      lines.push('');
      continue;
    }
    lines.push(`- 判定: ${run.status === 'pass' ? '合格' : '不合格'}`);
    if (run.entryPoints) lines.push(`- 手動記録 3 経路: ${renderEntryPointNote(run.entryPoints.summary)}`);
    lines.push('');
    lines.push('### 手動記録の入口');
    lines.push('');
    lines.push('| 経路 | 方法 | 到達水準 | 結果 | 備考 |');
    lines.push('|---|---|---|---|---|');
    for (const r of run.entryPoints?.results ?? []) {
      lines.push(`| ${r.entryPoint} | ${r.method} | ${formatCoverageLabel(r.coverage)} | ${r.status} | ${r.note} |`);
    }
    lines.push('');
    lines.push('### ポップアップのキーボード操作');
    lines.push('');
    if (!run.a11y) {
      lines.push(`- 未実施: ${run.a11ySkipReason ?? ''}`);
    } else {
      lines.push('| ID | 確認項目 | 結果 | 備考 |');
      lines.push('|---|---|---|---|');
      for (const r of run.a11y) {
        lines.push(`| ${r.id} | ${r.title} | ${r.status} | ${String(r.note).replaceAll('|', '/')} |`);
      }
    }
    lines.push('');
  }
  return sanitizeForShiftJisDocs(`${lines.join('\n')}\n`);
}

async function startFixturesWhenPortsFree(workDir) {
  const deadline = Date.now() + FIXTURE_PORT_WAIT_MS;
  for (;;) {
    try {
      return await startFixtureSuite({ workDir, rootDir: ROOT_DIR });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (!message.includes('free permitted loopback ports') || Date.now() > deadline) throw err;
      console.log(`[fixtures] permitted loopback ports busy, retrying in ${FIXTURE_PORT_POLL_MS / 1000}s: ${message}`);
      await new Promise((r) => setTimeout(r, FIXTURE_PORT_POLL_MS));
    }
  }
}

async function acceptConsentWithPointer(session) {
  const popup = await session.openExtensionPage('popup.html');
  try {
    await popup.waitForSelector('#privacyConsentModal', { visible: true, timeout: 15_000 });
    await popup.check('#consentCheckbox', true);
    await popup.click('#acceptConsentBtn');
    await popup.waitForSelector('#privacyConsentModal', { hidden: true, timeout: 10_000 });
    await new Promise((r) => setTimeout(r, 1000));
  } finally {
    await popup.close();
  }
}

async function runOneBrowser({ browser, unpackedDir, fixtures, runId }) {
  const isFirefox = browser === 'firefox';
  const session = isFirefox
    ? await launchFirefoxSmokeSession({ unpackedDir, ignoreTlsErrors: true })
    : await launchChromiumSmokeSession({ browserName: browser, unpackedDir, ignoreTlsErrors: true });
  const run = { browserVersion: session.browserVersion };
  try {
    if (isFirefox) {
      run.a11ySkipReason =
        'macOS の Firefox は既定で Tab がボタン類に移らない(OS のキーボード操作設定に従う)ため、Chromium と同じ判定ができない';
      await acceptConsentWithPointer(session);
    } else {
      console.log(`  [${browser}] popup keyboard: consent dialog`);
      const consent = await runConsentDialogKeyboardChecks({ session });
      console.log(`  [${browser}] popup keyboard: main screen`);
      const recordTag = `a11y-popup-${browser}-${runId}`;
      const main = await runMainScreenKeyboardChecks({
        session,
        targetUrl: `${fixtures.article.baseUrl}/long-article.html?tag=${recordTag}`,
        recordTag,
      });
      run.a11y = [...consent, ...main];
    }
    const optionsPage = await session.openExtensionPage('options.html');
    await waitForDashboardReady(optionsPage);
    console.log(`  [${browser}] manual record entry points`);
    run.entryPoints = await runBrowserUiEntryPointChecks({ session, optionsPage, fixtures, browserName: browser, runId });
    await optionsPage.close();
  } finally {
    await session.close();
  }
  run.status = computeBrowserStatus(run);
  return run;
}

async function main() {
  const opts = parseUiAutomationArgs();
  if (opts.help) {
    console.log('Usage: node scripts/ga-smoke/uiAutomation.mjs [--browsers=edge,brave,firefox] [--skip-build]');
    return;
  }
  const metadata = collectEnvironmentMetadata(ROOT_DIR, opts.browsers);
  const workDir = path.join(os.tmpdir(), `yasumaro-ui-automation-${Date.now()}`);
  const reportDir = path.join(ROOT_DIR, 'reports', 'ga-smoke', `ui-automation-${metadata.extensionVersion}-${metadata.date}`);
  mkdirSync(workDir, { recursive: true });
  mkdirSync(reportDir, { recursive: true });
  console.log(`Yasumaro UI automation smoke ― v${metadata.extensionVersion} (${metadata.gitSha}) on ${opts.browsers.join(', ')}`);

  let fixtures = null;
  const runs = {};
  try {
    const artifacts = buildAndExtractArtifacts({ rootDir: ROOT_DIR, workDir, browsers: opts.browsers, skipBuild: opts.skipBuild });
    fixtures = await startFixturesWhenPortsFree(workDir);
    const runId = Date.now().toString(36);
    for (const browser of opts.browsers) {
      console.log(`\n=== [${browser.toUpperCase()}] ===`);
      try {
        runs[browser] = await runOneBrowser({ browser, unpackedDir: artifacts[browser].unpackedDir, fixtures, runId });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`  [${browser}] failed: ${message}`);
        runs[browser] = { status: 'fail', error: message, browserVersion: metadata.browsers[browser]?.version };
      }
    }
  } finally {
    if (fixtures) await fixtures.closeAll().catch(() => undefined);
    rmSync(workDir, { recursive: true, force: true });
  }

  const jsonPath = path.join(reportDir, 'report.json');
  const mdPath = path.join(reportDir, 'report.md');
  writeFileSync(jsonPath, `${JSON.stringify({ metadata, runs }, null, 2)}\n`);
  writeFileSync(mdPath, renderUiAutomationMarkdown({ metadata, runs }));
  console.log(`\nReports:\n  - ${mdPath}\n  - ${jsonPath}`);

  const failed = Object.entries(runs).filter(([, r]) => r.status === 'fail').map(([b]) => b);
  if (failed.length > 0) {
    console.error(`[RESULT] FAILED on ${failed.join(', ')}`);
    process.exitCode = 1;
  } else {
    console.log('[RESULT] PASSED');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error(`[FATAL] ${err instanceof Error ? err.stack || err.message : String(err)}`);
    process.exit(1);
  });
}
