/**
 * Pure helpers for release version checks (no I/O).
 */

/** Drops the prerelease suffix ("6.11.0-dev" -> "6.11.0"). */
export function stripPrerelease(version) {
  return version.replace(/-[0-9A-Za-z.-]+$/, '');
}

/**
 * Stable release lines use an even minor version (6.10.x, 6.12.x).
 * Development/feature lines use an odd minor version (6.11.x).
 * Store uploads are allowed only for stable release lines.
 */
export function isStableReleaseLine(version) {
  const match = /^(\d+)\.(\d+)\.\d+(?:[-+].*)?$/.exec(String(version).trim());
  if (!match) return false;
  return Number(match[2]) % 2 === 0;
}

/**
 * True only when CHANGELOG has a "## [x.y.z]" (brackets optional) heading for
 * exactly this version. A plain substring match is not enough: "6.10.0" also
 * occurs inside "16.10.0" and "6.10.01".
 */
export function changelogHasVersionHeading(changelog, version) {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^##[ \\t]+\\[?${escaped}\\]?(?![0-9A-Za-z.-])`, 'm');
  return pattern.test(changelog);
}
