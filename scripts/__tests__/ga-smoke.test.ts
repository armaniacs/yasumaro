import AdmZip from 'adm-zip';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildChromiumContextOptions,
  buildChromiumLaunchArgs,
  preparePersistentProfile,
  prepareSmokeProfile,
  waitForExtensionWorker,
  waitForServiceWorker,
} from '../ga-smoke/drivers/chromiumSessionCore.mjs';
import {
  buildAndExtractArtifacts,
  normalizeManifestVersion,
  resolveArtifactTarget,
  resolveBrowserExecutable,
  verifyUnpackedArtifact,
} from '../ga-smoke/buildAndVerifyArtifacts.mjs';
import {
  startArticleServer,
  startMockAiServer,
  startMockObsidianServer,
} from '../ga-smoke/fixtureServers.mjs';
import {
  formatChromiumSessionVersion,
  resolveChromiumLaunchTarget,
} from '../ga-smoke/drivers/chromiumDriver.mjs';
import { parseCliArgs } from '../ga-smoke/index.mjs';
import {
  assertNoSecretLeak,
  formatStatusLabel,
  renderMarkdownReport,
  sanitizeForShiftJisDocs,
  writeSmokeReports,
} from '../ga-smoke/reporter.mjs';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('GA Smoke Runner — buildAndVerifyArtifacts', () => {
  it('normalizes semver prerelease and build metadata to Chrome manifest version', () => {
    expect(normalizeManifestVersion('6.9.77')).toBe('6.9.77');
    expect(normalizeManifestVersion('7.0.0-rc.1+build.5')).toBe('7.0.0');
  });

  it('passes when manifest matches and no E2E probe markers exist', () => {
    const dir = makeTempDir('ga-smoke-clean-');
    writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ version: '6.9.77' }));
    mkdirSync(path.join(dir, 'chunks'));
    writeFileSync(path.join(dir, 'chunks', 'background.js'), 'console.log("clean production build");');

    const res = verifyUnpackedArtifact(dir, '6.9.77');
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
    expect(res.scannedFiles).toBe(1);
  });

  it('fails loudly when manifest version drifts or probe markers leak into bundle', () => {
    const dir = makeTempDir('ga-smoke-dirty-');
    writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ version: '6.9.76' }));
    writeFileSync(path.join(dir, 'content.js'), 'const flag = "owE2eProbeEnabled";');

    const res = verifyUnpackedArtifact(dir, '6.9.77');
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('version mismatch'))).toBe(true);
    expect(res.errors.some((e) => e.includes('owE2eProbeEnabled'))).toBe(true);
  });

  it('maps Brave to the shared chrome ZIP and builds it only once', () => {
    const rootDir = makeTempDir('ga-smoke-root-');
    const workDir = makeTempDir('ga-smoke-work-');
    writeFileSync(path.join(rootDir, 'package.json'), JSON.stringify({ version: '6.9.77' }));
    mkdirSync(path.join(rootDir, 'dist'), { recursive: true });
    const zipPath = path.join(rootDir, 'dist', 'yasumaro-6.9.77-chrome.zip');
    const calls: string[][] = [];
    const logs: string[] = [];
    const fakeSpawn = (cmd: string, args: string[]) => {
      calls.push([cmd, ...args]);
      const zip = new AdmZip();
      zip.addFile('manifest.json', Buffer.from(JSON.stringify({ version: '6.9.77' })));
      zip.addFile('background.js', Buffer.from('console.log("clean production build");'));
      zip.writeZip(zipPath);
      return { status: 0 };
    };

    const artifacts = buildAndExtractArtifacts({
      rootDir,
      workDir,
      browsers: ['chrome', 'brave'],
      log: (message: string) => logs.push(message),
      spawn: fakeSpawn,
    });

    expect(calls).toEqual([['npx', 'wxt', 'zip', '-b', 'chrome']]);
    expect(artifacts.brave.buildTarget).toBe('chrome');
    expect(artifacts.brave.zipPath).toBe(zipPath);
    expect(artifacts.brave.unpackedDir).toContain(path.join('unpacked', 'brave'));
    expect(existsSync(path.join(artifacts.brave.unpackedDir, 'manifest.json'))).toBe(true);
    expect(logs.some((l) => l.includes('Reusing freshly built chrome ZIP for brave'))).toBe(true);
    expect(logs.some((l) => l.includes('Verified brave'))).toBe(true);
  });
});

describe('GA Smoke Runner — browser targets', () => {
  it('keeps the standard default browsers and maps Brave to the chrome artifact', () => {
    const defaults = parseCliArgs([], false);
    expect(defaults.browsers).toEqual(['chrome', 'edge', 'firefox']);
    expect(parseCliArgs(['--browsers=brave'], false).browsers).toEqual(['brave']);
    expect(parseCliArgs(['--browsers=chrome,brave'], false).browsers).toEqual(['chrome', 'brave']);

    expect(resolveArtifactTarget('brave')).toBe('chrome');
    expect(resolveArtifactTarget('chrome')).toBe('chrome');
    expect(() => resolveArtifactTarget('safari')).toThrow(/Unsupported browser/);
  });

  it('resolves Brave from GA_SMOKE_BRAVE_BIN', () => {
    expect(resolveBrowserExecutable('brave', { GA_SMOKE_BRAVE_BIN: process.execPath })).toBe(
      process.execPath,
    );
  });

  it('launches Chrome and Edge through branded channels when no override is set', () => {
    expect(resolveChromiumLaunchTarget('chrome', {})).toEqual({ channel: 'chrome' });
    expect(resolveChromiumLaunchTarget('edge', {})).toEqual({ channel: 'msedge' });
  });

  it('launches Chrome and Edge from GA_SMOKE_<BROWSER>_BIN when it points to a file', () => {
    expect(resolveChromiumLaunchTarget('chrome', { GA_SMOKE_CHROME_BIN: process.execPath })).toEqual({
      executablePath: process.execPath,
    });
    expect(resolveChromiumLaunchTarget('edge', { GA_SMOKE_EDGE_BIN: process.execPath })).toEqual({
      executablePath: process.execPath,
    });
    // The Chrome override must not leak into another browser.
    expect(resolveChromiumLaunchTarget('edge', { GA_SMOKE_CHROME_BIN: process.execPath })).toEqual({
      channel: 'msedge',
    });
  });

  it('fails loudly when GA_SMOKE_CHROME_BIN points to a missing file', () => {
    const missing = path.join(makeTempDir('ga-smoke-bin-'), 'no-such-chrome');
    expect(() => resolveChromiumLaunchTarget('chrome', { GA_SMOKE_CHROME_BIN: missing })).toThrow(
      /GA_SMOKE_CHROME_BIN points to a missing executable/,
    );
  });

  it('labels an overridden binary with its product name so Chrome for Testing is not read as Chrome', () => {
    expect(
      formatChromiumSessionVersion('159.0.8154.112', 'Google Chrome for Testing 159.0.8154.112'),
    ).toBe('Google Chrome for Testing 159.0.8154.112');
    expect(formatChromiumSessionVersion('158.0.8127.38', null)).toBe('158.0.8127.38');
    // A --version string from a different build than the one CDP reports is not trusted.
    expect(formatChromiumSessionVersion('159.0.8154.112', 'Google Chrome 158.0.8127.38')).toBe(
      '159.0.8154.112',
    );
  });

  it('launches Brave by executable path and rejects non-Chromium browsers', () => {
    expect(resolveChromiumLaunchTarget('brave', { GA_SMOKE_BRAVE_BIN: process.execPath })).toEqual({
      executablePath: process.execPath,
    });
    expect(() => resolveChromiumLaunchTarget('firefox', {})).toThrow(/Unsupported Chromium smoke browser/);
  });
});

describe('GA Smoke Runner — chromiumSessionCore', () => {
  it('builds the same launch args and context options for smoke and upgrade sessions', () => {
    const smokeEdgeArgs = buildChromiumLaunchArgs({ extensionDir: '/ext', useCdpLoad: false });
    const upgradeEdgeArgs = buildChromiumLaunchArgs({ extensionDir: '/ext', useCdpLoad: false });
    expect(smokeEdgeArgs).toEqual([
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions-except=/ext',
      '--load-extension=/ext',
    ]);
    expect(upgradeEdgeArgs).toEqual(smokeEdgeArgs);

    const smokeEdgeOptions = buildChromiumContextOptions({
      launchTarget: resolveChromiumLaunchTarget('edge', {}),
      args: smokeEdgeArgs,
      useCdpLoad: false,
    });
    const upgradeEdgeOptions = buildChromiumContextOptions({
      launchTarget: resolveChromiumLaunchTarget('edge', {}),
      args: upgradeEdgeArgs,
      useCdpLoad: false,
    });
    expect(upgradeEdgeOptions).toEqual(smokeEdgeOptions);
    expect(upgradeEdgeOptions).toEqual({
      channel: 'msedge',
      headless: false,
      args: smokeEdgeArgs,
      serviceWorkers: 'allow',
    });

    const cdpBraveArgs = buildChromiumLaunchArgs({ extensionDir: '/ext', useCdpLoad: true });
    expect(cdpBraveArgs).toEqual([
      '--no-first-run',
      '--no-default-browser-check',
      '--enable-unsafe-extension-debugging',
    ]);
    expect(
      buildChromiumContextOptions({
        launchTarget: { executablePath: '/brave' },
        args: cdpBraveArgs,
        useCdpLoad: true,
      })
    ).toEqual({
      executablePath: '/brave',
      headless: false,
      ignoreDefaultArgs: ['--disable-extensions'],
      args: cdpBraveArgs,
      serviceWorkers: 'allow',
    });
  });

  it('adds locale, TLS and isolated download options for the smoke session only', () => {
    const args = buildChromiumLaunchArgs({
      extensionDir: '/ext',
      useCdpLoad: true,
      locale: 'ja',
      ignoreTlsErrors: true,
    });
    expect(args).toEqual([
      '--no-first-run',
      '--no-default-browser-check',
      '--enable-unsafe-extension-debugging',
      '--ignore-certificate-errors',
      '--lang=ja',
    ]);
    expect(
      buildChromiumContextOptions({
        launchTarget: { channel: 'chrome' },
        args,
        useCdpLoad: true,
        locale: 'ja',
        acceptDownloads: true,
        downloadsDir: '/dl',
      })
    ).toEqual({
      channel: 'chrome',
      headless: false,
      ignoreDefaultArgs: ['--disable-extensions'],
      locale: 'ja',
      args,
      serviceWorkers: 'allow',
      acceptDownloads: true,
      downloadsPath: '/dl',
    });
  });

  it('prepares a fresh smoke profile with isolated download preferences and persistent dirs without prefs', () => {
    const parent = makeTempDir('ga-smoke-profile-');
    const existing = path.join(parent, 'existing-profile');
    const configured = prepareSmokeProfile({ browserName: 'chrome', profileDir: existing });
    expect(configured).toEqual({
      profileDir: existing,
      downloadsDir: path.join(existing, 'smoke-downloads'),
      ownsProfile: false,
    });
    const prefs = JSON.parse(
      readFileSync(path.join(existing, 'Default', 'Preferences'), 'utf8')
    ) as {
      download: { default_directory: string; prompt_for_download: boolean; directory_upgrade: boolean };
      savefile: { default_directory: string };
    };
    expect(prefs).toEqual({
      download: {
        default_directory: path.join(existing, 'smoke-downloads'),
        prompt_for_download: false,
        directory_upgrade: true,
      },
      savefile: { default_directory: path.join(existing, 'smoke-downloads') },
    });

    const fresh = prepareSmokeProfile({ browserName: 'brave' });
    tempDirs.push(fresh.profileDir);
    expect(fresh.ownsProfile).toBe(true);
    expect(path.basename(fresh.profileDir)).toMatch(/^yasumaro-ga-smoke-brave-/);
    expect(existsSync(path.join(fresh.profileDir, 'Default', 'Preferences'))).toBe(true);
    expect(existsSync(fresh.downloadsDir)).toBe(true);

    const persistent = path.join(parent, 'persistent-profile');
    expect(preparePersistentProfile(persistent)).toBe(persistent);
    expect(existsSync(persistent)).toBe(true);
    expect(existsSync(path.join(persistent, 'Default', 'Preferences'))).toBe(false);
  });

  it('waits for a service worker and returns null on timeout', async () => {
    vi.useFakeTimers();
    try {
      const sw = { url: () => 'chrome-extension://abc/background.js' };
      let polls = 0;
      const context = { serviceWorkers: () => (++polls >= 3 ? [sw] : []) };
      const pending = waitForServiceWorker(context, 1000);
      await vi.advanceTimersByTimeAsync(400);
      await expect(pending).resolves.toBe(sw);
      expect(polls).toBe(3);

      const timedOut = waitForServiceWorker({ serviceWorkers: () => [] }, 500);
      await vi.advanceTimersByTimeAsync(600);
      await expect(timedOut).resolves.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('waits for an extension worker by id, any extension worker, and times out', async () => {
    vi.useFakeTimers();
    try {
      const other = { url: () => 'chrome-extension://other/background.js' };
      const matching = { url: () => 'chrome-extension://abc/background.js' };
      const webWorker = { url: () => 'https://example.com/sw.js' };
      let polls = 0;
      const context = {
        serviceWorkers: () => {
          polls += 1;
          return polls === 1 ? [webWorker, other] : [webWorker, other, matching];
        },
      };
      const pending = waitForExtensionWorker(context, 'abc', 1000);
      await vi.advanceTimersByTimeAsync(200);
      await expect(pending).resolves.toBe(matching);

      let anyPolls = 0;
      const anyContext = {
        serviceWorkers: () => {
          anyPolls += 1;
          return anyPolls === 1 ? [webWorker] : [webWorker, other];
        },
      };
      const anyPending = waitForExtensionWorker(anyContext, undefined, 1000);
      await vi.advanceTimersByTimeAsync(200);
      await expect(anyPending).resolves.toBe(other);

      const timedOut = waitForExtensionWorker({ serviceWorkers: () => [] }, 'abc', 500);
      await vi.advanceTimersByTimeAsync(600);
      await expect(timedOut).resolves.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('GA Smoke Runner — fixtureServers', () => {
  it('simulates Obsidian auth, strong ETag, single 412 conflict, and always-412 conflict', async () => {
    const obsidian = await startMockObsidianServer({ port: 0, apiKey: 'test-obs-key' });
    try {
      const unauth = await fetch(`${obsidian.baseUrl}/`);
      expect(unauth.status).toBe(401);

      const authHeaders = { Authorization: 'Bearer test-obs-key' };
      const okRoot = await fetch(`${obsidian.baseUrl}/`, { headers: authHeaders });
      expect(okRoot.status).toBe(200);

      // Normal PUT + GET with strong ETag
      const put1 = await fetch(`${obsidian.baseUrl}/vault/smoke/today.md`, {
        method: 'PUT',
        headers: authHeaders,
        body: '# Daily\n- Entry 1\n',
      });
      expect(put1.status).toBe(204);

      const get1 = await fetch(`${obsidian.baseUrl}/vault/smoke/today.md`, { headers: authHeaders });
      expect(get1.status).toBe(200);
      const etag1 = get1.headers.get('etag');
      expect(etag1).toMatch(/^"smoke-v\d+"$/);

      // Single 412 conflict mode: 1st PUT -> 412 + concurrent edit, 2nd PUT with new ETag -> 204
      obsidian.setMode('conflict_once');
      const conflictPut = await fetch(`${obsidian.baseUrl}/vault/smoke/today.md`, {
        method: 'PUT',
        headers: { ...authHeaders, 'If-Match': etag1! },
        body: '# Daily\n- Entry 2\n',
      });
      expect(conflictPut.status).toBe(412);

      const reread = await fetch(`${obsidian.baseUrl}/vault/smoke/today.md`, { headers: authHeaders });
      expect(await reread.text()).toContain('Concurrent Obsidian Edit');
      const etag2 = reread.headers.get('etag')!;
      expect(etag2).not.toBe(etag1);

      const retryPut = await fetch(`${obsidian.baseUrl}/vault/smoke/today.md`, {
        method: 'PUT',
        headers: { ...authHeaders, 'If-Match': etag2 },
        body: '# Daily\n- Concurrent Obsidian Edit\n- Entry 2\n',
      });
      expect(retryPut.status).toBe(204);

      // Always 412 mode
      obsidian.setMode('conflict_always');
      const failPut = await fetch(`${obsidian.baseUrl}/vault/smoke/today.md`, {
        method: 'PUT',
        headers: authHeaders,
        body: 'attempt',
      });
      expect(failPut.status).toBe(412);
    } finally {
      await obsidian.close();
    }
  });

  it('captures AI payloads and serves Cache-Control: private + PII test pages', async () => {
    const [ai, article] = await Promise.all([startMockAiServer({ port: 0 }), startArticleServer()]);
    try {
      const aiRes = await fetch(`${ai.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'smoke-model', messages: [{ role: 'user', content: 'hello' }] }),
      });
      expect(aiRes.status).toBe(200);
      const aiJson = (await aiRes.json()) as { choices: Array<{ message: { content: string } }> };
      expect(aiJson.choices[0]?.message.content).toContain('Mock AI summary');
      expect(ai.getCaptured()).toHaveLength(1);

      const privRes = await fetch(`${article.baseUrl}/private-pii.html`);
      expect(privRes.status).toBe(200);
      expect(privRes.headers.get('cache-control')).toContain('private');
      expect(await privRes.text()).toContain('smoke.secret.user@example.com');
    } finally {
      await Promise.all([ai.close(), article.close()]);
    }
  });
});

describe('GA Smoke Runner — CLI & reporter', () => {
  it('parses CLI flags cleanly and rejects unknown browsers', () => {
    const parsed = parseCliArgs(['--browsers=chrome,firefox', '--skip-build', '--live', '--no-assisted'], true);
    expect(parsed.browsers).toEqual(['chrome', 'firefox']);
    expect(parsed.skipBuild).toBe(true);
    expect(parsed.live).toBe(true);
    expect(parsed.assisted).toBe(false);

    expect(() => parseCliArgs(['--browsers=safari'], false)).toThrow(/Unknown browser/);
  });

  it('sanitizes EM DASH for Shift-JIS compliance and blocks secret leaks', () => {
    expect(sanitizeForShiftJisDocs('A — B ≤ C')).toBe('A ― B ≦ C');
    expect(formatStatusLabel('pass')).toBe('合格(自動)');
    expect(() => assertNoSecretLeak('leaked SECRET_KEY_12345 here', ['SECRET_KEY_12345'])).toThrow(
      /Secret leak detected/,
    );

    const reportDir = makeTempDir('ga-smoke-report-');
    const md = renderMarkdownReport({
      metadata: {
        date: '2026-11-25',
        extensionVersion: '6.9.77',
        manifestVersion: '6.9.77',
        gitSha: 'abc1234',
        os: 'macOS 27.2.1',
        browsers: {
          chrome: { version: 'Chrome 158' },
          edge: { version: 'Edge 158' },
          firefox: { version: 'Firefox 159' },
        },
      },
      suitesByBrowser: {
        chrome: {
          browserVersion: '158.0.8127.38',
          results: [{ id: 1, name: '初回起動', status: 'pass', note: 'OK' }],
        },
      },
      localeResults: { ja: { ok: true, hasRawMsg: false }, 'en-US': { ok: true, hasRawMsg: false } },
    });
    expect(md).not.toContain('\u2014');
    expect(md).not.toContain('Brave');
    expect(md).toContain('| # | Chrome | Edge | Firefox | 備考 |');
    expect(md).toContain('| 1 | 合格(自動) | 未 | 未 |');

    const written = writeSmokeReports({
      reportDir,
      metadata: {
        date: '2026-11-25',
        extensionVersion: '6.9.77',
        manifestVersion: '6.9.77',
        gitSha: 'abc1234',
        os: 'macOS 27.2.1',
        browsers: {},
      },
      suitesByBrowser: {},
      localeResults: null,
      secrets: ['SUPER_SECRET_TOKEN_999'],
    });
    expect(written.mdPath).toContain('report.md');
  });

  it('adds a Brave column and run-log line only when Brave ran', () => {
    const metadata = {
      date: '2026-12-20',
      extensionVersion: '6.9.87',
      manifestVersion: '6.9.87',
      gitSha: 'abc1234',
      os: 'macOS 27.2.1',
      browsers: {
        chrome: { version: 'not-installed' },
        edge: { version: 'Microsoft Edge 158.0.4370.61' },
        firefox: { version: 'firefox/163.0' },
        brave: { version: 'Brave Browser 159.1.101.66' },
      },
    };
    const braveSuite = {
      browserVersion: '159.0.8154.107',
      results: [{ id: 1, name: '初回起動', status: 'pass', note: 'OK' }],
    };
    const md = renderMarkdownReport({
      metadata,
      suitesByBrowser: { brave: braveSuite },
      localeResults: { ja: { ok: true, hasRawMsg: false }, 'en-US': { ok: true, hasRawMsg: false } },
    });

    expect(md).toContain('| # | Chrome | Edge | Firefox | Brave | 備考 |');
    expect(md).toContain('| 1 | 未 | 未 | 未 | 合格(自動) | brave: OK |');
    expect(md).toContain('- Brave の版 / 結果: 159.0.8154.107 / 合格 1・一部自動 0・不合格 0');
    expect(md).toContain('- Chrome の版 / 結果: not-installed / 未実施');
    expect(md).not.toMatch(/\u2014/);
  });
});
