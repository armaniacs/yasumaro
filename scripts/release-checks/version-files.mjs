/**
 * Single owner of release version-file parsing, normalization, and CHANGELOG
 * heading matching. The release check scripts and build helpers import this
 * module instead of carrying private copies.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { stripPrerelease, changelogHasVersionHeading } from './release-version.mjs';

export { stripPrerelease, changelogHasVersionHeading };

export const VERSION_FILES = [
  'package.json',
  'wxt.config.ts',
  'docs/version.json',
  'cli/Cargo.toml',
  'cli/Cargo.lock',
];

/** Read package.json's version field with the legacy extraction error text. */
export function readPackageVersion(rootDir) {
  const packageJsonPath = join(rootDir, 'package.json');
  const content = readFileSync(packageJsonPath, 'utf8');
  const match = content.match(/"version"\s*:\s*"([^"]+)"/);
  if (!match) {
    throw new Error(`Could not extract version from ${packageJsonPath}`);
  }
  return match[1];
}

/** Extract the version string from a tracked version file's content. */
export function extractVersion(content, filePath, rootDir = process.cwd()) {
  if (filePath.includes('package.json')) {
    const match = content.match(/"version"\s*:\s*"([^"]+)"/);
    return match ? match[1] : null;
  }

  if (filePath.includes('cli/Cargo.toml')) {
    const match = content.match(/^version\s*=\s*"([^"]+)"/m);
    return match ? match[1] : null;
  }

  if (filePath.includes('cli/Cargo.lock')) {
    const match = content.match(/\[\[package\]\]\r?\nname = "yasumaro"\r?\nversion = "([^"]+)"/);
    return match ? match[1] : null;
  }

  if (filePath.includes('wxt.config.ts')) {
    if (content.includes('pkg.version')) {
      return readPackageVersion(rootDir);
    }
    const match = content.match(/version\s*:\s*['"]([^'"]+)['"]/);
    return match ? match[1] : null;
  }

  if (filePath.endsWith('.json')) {
    const match = content.match(/"version"\s*:\s*"([^"]+)"/);
    return match ? match[1] : null;
  }

  return null;
}

export function readVersions(rootDir) {
  const versions = {};
  for (const file of VERSION_FILES) {
    const content = readFileSync(join(rootDir, file), 'utf8');
    const version = extractVersion(content, file, rootDir);
    if (!version) {
      throw new Error(`Could not extract version from ${file}`);
    }
    versions[file] = version;
  }
  return versions;
}

/** Strip build metadata and prerelease suffix for browser manifest versions. */
export function normalizeManifestVersion(version) {
  return version.replace(/\+[^+]*$/, '').replace(/-[0-9A-Za-z.-]+$/, '');
}
