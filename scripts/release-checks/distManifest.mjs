/**
 * Shared built-manifest checks used by both check-build and check-manifest.
 * Keeps Manifest V3, CSP-presence, and icon-file verdicts on one rule set.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Core MV3 verdicts for an already-parsed manifest.
 * Returns { ok, pass, fail } where pass/fail are arrays of messages.
 */
export function validateManifestCore(manifest) {
  const pass = [];
  const fail = [];
  if (manifest.manifest_version === 3) {
    pass.push('manifest_version is 3');
  } else {
    fail.push(`manifest_version is ${manifest.manifest_version}, expected 3`);
  }

  if (!manifest.background || !manifest.background.scripts) {
    pass.push('No V2 background.scripts');
  } else {
    fail.push('Uses V2 background.scripts instead of service_worker');
  }

  if (manifest.background && manifest.background.service_worker) {
    pass.push('Uses service_worker (Manifest V3 compliant)');
  } else {
    fail.push('No service_worker found in manifest');
  }

  if (manifest.browser_action) {
    fail.push('Uses V2 browser_action — must use action');
  } else {
    pass.push('No V2 browser_action');
  }

  if (manifest.action) {
    pass.push('"action" key present in manifest');
  } else {
    fail.push('Missing "action" key in manifest');
  }

  if (manifest.content_security_policy) {
    pass.push('Content-Security-Policy is defined');
  } else {
    fail.push('No content_security_policy found in manifest');
  }

  return { ok: fail.length === 0, pass, fail };
}

/** Missing icon paths declared by the manifest. */
export function findMissingIcons(manifest, distDir) {
  if (!manifest.icons) return [];
  const missing = [];
  for (const [size, iconPath] of Object.entries(manifest.icons)) {
    if (!existsSync(join(distDir, iconPath))) {
      missing.push(`${size}x${size} (${iconPath})`);
    }
  }
  return missing;
}
