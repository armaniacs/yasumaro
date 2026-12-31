/**
 * chromiumSessionCore.mjs — shared Chromium session plumbing for the GA smoke
 * driver and the 6.8 upgrade test.
 *
 * Both scripts launch a persistent Chromium profile with the unpacked
 * extension loaded and then wait for its MV3 service worker. The shared core
 * owns:
 * - Playwright launch target resolution (Chrome/Edge branded channels vs an
 *   explicit executablePath for Brave or GA_SMOKE_<BROWSER>_BIN)
 * - profile / Downloads preparation
 * - launchPersistentContext arguments (CDP `Extensions.loadUnpacked` path vs
 *   `--load-extension` path)
 * - service worker / extension worker waiting
 *
 * Callers keep their own return shapes, console/error capture, extension
 * loading flow and cleanup (`close()` / profile removal).
 */

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveBrowserExecutable } from '../buildAndVerifyArtifacts.mjs';

export const SW_WAIT_TIMEOUT_MS = 15_000;
const SW_POLL_MS = 200;
const CHANNEL_BY_BROWSER = { chrome: 'chrome', edge: 'msedge' };

/**
 * Decide how Playwright should start a Chromium browser: an explicit
 * `executablePath` (Brave, or Chrome/Edge with `GA_SMOKE_<BROWSER>_BIN` set to
 * an existing file) or a branded Playwright `channel`.
 */
export function resolveChromiumLaunchTarget(browserName, env = process.env) {
  if (browserName === 'brave') {
    const executablePath = resolveBrowserExecutable('brave', env);
    if (!executablePath) {
      throw new Error(
        'Brave Browser executable not found. Install Brave or set GA_SMOKE_BRAVE_BIN.',
      );
    }
    return { executablePath };
  }
  const channel = CHANNEL_BY_BROWSER[browserName];
  if (!channel) {
    throw new Error(`Unsupported Chromium smoke browser: ${browserName}`);
  }
  const envKey = `GA_SMOKE_${browserName.toUpperCase()}_BIN`;
  const override = env[envKey];
  if (override) {
    if (!existsSync(override)) {
      throw new Error(`${envKey} points to a missing executable: ${override}`);
    }
    return { executablePath: override };
  }
  return { channel };
}

/**
 * Fresh, empty smoke profile with an isolated Downloads directory. Writes the
 * Default/Preferences download folder so chrome.downloads writes
 * deterministic files without touching ~/Downloads.
 */
export function prepareSmokeProfile({ browserName, profileDir: existingProfileDir }) {
  const ownsProfile = !existingProfileDir;
  const profileDir =
    existingProfileDir ??
    path.join(os.tmpdir(), `yasumaro-ga-smoke-${browserName}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const downloadsDir = path.join(profileDir, 'smoke-downloads');
  mkdirSync(path.join(profileDir, 'Default'), { recursive: true });
  mkdirSync(downloadsDir, { recursive: true });
  writeFileSync(
    path.join(profileDir, 'Default', 'Preferences'),
    JSON.stringify({
      download: {
        default_directory: downloadsDir,
        prompt_for_download: false,
        directory_upgrade: true,
      },
      savefile: { default_directory: downloadsDir },
    }),
  );
  return { profileDir, downloadsDir, ownsProfile };
}

/** Ensure the persistent profile directory exists (upgrade test reuses it). */
export function preparePersistentProfile(profileDir) {
  mkdirSync(profileDir, { recursive: true });
  return profileDir;
}

/**
 * Launch args shared by smoke and upgrade sessions. `useCdpLoad` selects the
 * Chrome/Brave CDP path (`--enable-unsafe-extension-debugging`) over the Edge
 * `--load-extension` path.
 */
export function buildChromiumLaunchArgs({
  extensionDir,
  useCdpLoad,
  locale,
  ignoreTlsErrors = false,
}) {
  return [
    '--no-first-run',
    '--no-default-browser-check',
    ...(useCdpLoad
      ? ['--enable-unsafe-extension-debugging']
      : [`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`]),
    ...(ignoreTlsErrors ? ['--ignore-certificate-errors'] : []),
    ...(locale ? [`--lang=${locale}`] : []),
  ];
}

/**
 * launchPersistentContext options shared by smoke and upgrade sessions.
 * `acceptDownloads` adds the smoke session's isolated Downloads wiring.
 */
export function buildChromiumContextOptions({
  launchTarget,
  args,
  useCdpLoad,
  locale,
  acceptDownloads = false,
  downloadsDir,
}) {
  return {
    ...launchTarget,
    headless: false,
    ...(useCdpLoad ? { ignoreDefaultArgs: ['--disable-extensions'] } : {}),
    ...(locale ? { locale } : {}),
    args,
    serviceWorkers: 'allow',
    ...(acceptDownloads
      ? { acceptDownloads: true, downloadsPath: downloadsDir }
      : {}),
  };
}

/** Wait for the first service worker to register (smoke CDP/Edge path). */
export async function waitForServiceWorker(context, timeoutMs = SW_WAIT_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const sws = context.serviceWorkers();
    if (sws.length > 0) return sws[0];
    await new Promise((r) => setTimeout(r, SW_POLL_MS));
  }
  return null;
}

/**
 * Wait for an extension service worker. With `extensionId` the worker URL
 * must belong to that extension; without it any chrome-extension:// worker
 * matches (upgrade test's first launch).
 */
export async function waitForExtensionWorker(context, extensionId, timeoutMs = SW_WAIT_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const sw = context
      .serviceWorkers()
      .find((w) => (extensionId ? w.url().startsWith(`chrome-extension://${extensionId}/`) : w.url().startsWith('chrome-extension://')));
    if (sw) return sw;
    await new Promise((r) => setTimeout(r, SW_POLL_MS));
  }
  return null;
}
