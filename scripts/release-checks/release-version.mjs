/**
 * Pure helpers for release version checks (no I/O).
 */

/** Drops the prerelease suffix ("6.11.0-dev" -> "6.11.0"). */
export function stripPrerelease(version) {
  return version.replace(/-[0-9A-Za-z.-]+$/, '');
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
