#!/usr/bin/env node

/**
 * amo-submit.mjs — submit the Firefox build to AMO (listed channel) for release.yml.
 *
 * Runs `publish-extension` (the WXT/Wally CLI from `publish-browser-extension`,
 * already a direct devDependency) instead of `web-ext sign`. The workflow runs
 * `node scripts/publish/amo-submit.mjs`; inputs arrive via env
 * (FIREFOX_JWT_ISSUER / FIREFOX_JWT_SECRET / AMO_AUTO_SUBMIT / VERSION).
 *
 * AMO has no draft state: a listed-channel upload is a submission for
 * review, so the workflow gates the whole step on hashFiles() and this
 * script repeats the AMO_AUTO_SUBMIT gate with the shell's skip message.
 * The reviewer rebuilds from the sources archive, so it must travel with
 * the bundle. publish-extension returns after creating the version upload;
 * unlike web-ext sign it never waits for review approval, so the runner is
 * not held for the multi-day manual review. The tool comes from
 * devDependencies (npm ci / package-lock.json), so it is not fetched at
 * runtime alongside the store credentials in this environment.
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { GECKO_ADDON_ID } from '../../src/utils/amoAddonId.ts';
import { StepFailed, defaultRun, isCliEntry, runCli } from './lib.mjs';

export function submitAmo(env, deps = {}) {
  const { log = console.log, run = defaultRun, cwd = process.cwd(), exists = existsSync } = deps;

  if (env.AMO_AUTO_SUBMIT !== 'true') {
    log("AMO_AUTO_SUBMIT is not 'true'; skipping AMO submission");
    return;
  }

  const version = env.VERSION ?? '';
  const firefoxZip = `dist/yasumaro-${version}-firefox.zip`;
  const sourcesZip = `dist/yasumaro-${version}-sources.zip`;

  // The Firefox build and Prepare step own these archives; submitting without
  // them would fail after credentials are already in play (P17).
  if (!exists(join(cwd, firefoxZip))) {
    log(`Firefox archive ${firefoxZip} is missing; run the Firefox build step first`);
    throw new StepFailed();
  }
  if (!exists(join(cwd, sourcesZip))) {
    log(`AMO sources archive ${sourcesZip} is missing; run the Prepare AMO sources archive step first`);
    throw new StepFailed();
  }

  const exitCode = run(
    'npx',
    [
      'publish-extension',
      '--firefox-zip',
      firefoxZip,
      '--firefox-sources-zip',
      sourcesZip,
      '--firefox-extension-id',
      GECKO_ADDON_ID,
      '--firefox-channel',
      'listed',
    ],
    { cwd, env: { ...process.env, ...env }, stdio: 'inherit' }
  );
  if (exitCode !== 0) throw new StepFailed(exitCode);
  log(`AMO submission submitted: ${sourcesZip}`);
}

if (isCliEntry(import.meta.url)) {
  runCli(() => submitAmo(process.env));
}
