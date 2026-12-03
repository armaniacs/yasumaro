/**
 * Test that all version files (package.json, wxt.config.ts, docs/version.json,
 * cli/Cargo.toml, cli/Cargo.lock) have matching version numbers. This prevents
 * the build from failing due to version drift. The CLI files are covered since
 * v6.9.85: a stale cli/Cargo.lock passed `npm run validate` but failed CI's
 * `cargo clippy --locked`.
 */

import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { readFileSync } from 'fs';
import { repoRootFromUrl } from '../../../testDir/repoRoot.js';

// Import the shared version check logic from the build script
import { readVersions, VERSION_FILES } from '../../../scripts/check-version-consistency.js';

// Source-scanning gate: always read the real repo tree, even when this test
// itself runs from inside a Stryker sandbox copy.
const ROOT = repoRootFromUrl(import.meta.url);

describe('version consistency', () => {
  it('should read the same version from all version files', () => {
    const versions = readVersions(ROOT);

    // Log versions for visibility in test output
    console.log('Versions found:', JSON.stringify(versions, null, 2));

    const values = Object.values(versions);
    const unique = new Set(values);

    expect(unique.size).toBe(1);
  });

  it('should extract a valid semver from each file', () => {
    const versions = readVersions(ROOT);

    for (const [file, version] of Object.entries(versions)) {
      // main carries a development marker (e.g. "6.9.0-dev"); a bare
      // X.Y.Z is the released form.
      expect(version).toMatch(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/);
    }
  });

  it('should read all expected version files', () => {
    const expected = [
      'package.json',
      'wxt.config.ts',
      'docs/version.json',
      'cli/Cargo.toml',
      'cli/Cargo.lock'
    ];
    expect(VERSION_FILES).toEqual(expected);
  });

  it('E2E test PRIVACY_POLICY_VERSION should match source constant', () => {
    const sourceContent = readFileSync(join(ROOT, 'src/utils/storage/privacyConsent.ts'), 'utf-8');
    const sourceMatch = sourceContent.match(/export const PRIVACY_POLICY_VERSION\s*=\s*'([^']+)'/);
    expect(sourceMatch, 'PRIVACY_POLICY_VERSION not found in src/utils/storage/privacyConsent.ts').not.toBeNull();
    const sourceVersion = sourceMatch![1];

    const e2eContent = readFileSync(join(ROOT, 'testDir/e2e/fixtures/privacyConsentSeed.ts'), 'utf-8');
    const e2eMatch = e2eContent.match(/const PRIVACY_POLICY_VERSION\s*=\s*'([^']+)'/);
    expect(e2eMatch, 'PRIVACY_POLICY_VERSION not found in testDir/e2e/fixtures/privacyConsentSeed.ts').not.toBeNull();
    const e2eVersion = e2eMatch![1];

    expect(
      e2eVersion,
      `E2E test PRIVACY_POLICY_VERSION ('${e2eVersion}') does not match source ('${sourceVersion}'). Update the E2E helper constant.`
    ).toBe(sourceVersion);
  });

  it('package-lock.json should be in sync with package.json (prevents npm ci failures in CI)', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8')) as {
      version: string;
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const lock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf-8')) as {
      version: string;
      packages: Record<string, { version: string; dependencies?: Record<string, string>; devDependencies?: Record<string, string> }>;
    };

    // Root package version must match
    expect(lock.version).toBe(pkg.version);
    expect(lock.packages['']!.version).toBe(pkg.version);

    // All direct dependencies declared in package.json must exist in the lock file
    const allDeclared = {
      ...pkg.dependencies,
      ...pkg.devDependencies,
    };
    const lockedPackageNames = new Set(
      Object.keys(lock.packages)
        .filter((k) => k !== '')
        .map((k) => k.replace(/^node_modules\//, '').replace(/\/node_modules\/.*/, ''))
    );

    const missing: string[] = [];
    for (const dep of Object.keys(allDeclared)) {
      if (!lockedPackageNames.has(dep)) {
        missing.push(dep);
      }
    }

    expect(missing, `These packages are in package.json but missing from package-lock.json. Run "npm install" to fix: ${missing.join(', ')}`).toHaveLength(0);
  });
});
