#!/usr/bin/env node

/**
 * Version consistency checker for Yasumaro
 * Ensures all version-related files have matching version numbers
 */

import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import {
  VERSION_FILES,
  extractVersion,
  readVersions,
} from './release-checks/version-files.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = join(__dirname, '..');

export { VERSION_FILES, extractVersion, readVersions };

export function checkVersionConsistency(rootDir) {
  const versions = readVersions(rootDir);

  console.log('🔍 Checking version consistency...\n');
  Object.entries(versions).forEach(([file, version]) => {
    console.log(`📄 ${file}: ${version}`);
  });

  const uniqueVersions = [...new Set(Object.values(versions))];
  if (uniqueVersions.length === 1) {
    console.log(`\n✅ All version files are consistent: ${uniqueVersions[0]}`);
    return true;
  }

  console.error('\n❌ Version mismatch detected!');
  console.error('Found versions:');
  Object.entries(versions).forEach(([file, version]) => {
    console.error(`  ${file}: ${version}`);
  });
  console.error('\nPlease update all version files to match.');
  return false;
}

// CLI entry point
if (process.argv[1] && (process.argv[1].includes('check-version-consistency'))) {
  const result = checkVersionConsistency(ROOT_DIR);
  if (!result) process.exit(1);
}