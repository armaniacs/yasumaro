#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8'));
const out = JSON.stringify({ version: pkg.version }, null, 2) + '\n';
writeFileSync(new URL('../docs/version.json', import.meta.url), out);
console.log(`synced docs/version.json -> ${pkg.version}`);

// package-lock.json carries the same version twice (top-level "version" and
// packages[""].version). A package.json-only bump leaves the lock stale and
// trips versionConsistency.test.ts (seen at 6.9.58 and again at 6.9.59), so the
// SSOT sync covers it too. Only those two lines are touched — no full
// lockfile rewrite — to keep the diff minimal.
const lockUrl = new URL('../package-lock.json', import.meta.url);
const lock = readFileSync(lockUrl, 'utf-8');
const synced = lock
  .replace(/"version": "[^"]*"/, `"version": "${pkg.version}"`)
  .replace(/(""\s*:\s*\{\s*"name": "[^"]*",\s*)"version": "[^"]*"/, `$1"version": "${pkg.version}"`);
if (synced !== lock) {
  writeFileSync(lockUrl, synced);
  console.log(`synced package-lock.json -> ${pkg.version}`);
} else {
  console.log('package-lock.json already in sync');
}

// cli/Cargo.toml + cli/Cargo.lock: synced here since v6.9.85. A package.json-only
// bump left the lock's workspace-package version stale and CI's
// `cargo clippy/test --locked` failed with "cannot update the lock file ... because
// --locked was passed" (seen at 6.9.85, CI run 47046169859). Only the yasumaro
// package's own version line is touched in each file — dependency pins are untouched.
const cargoTomlUrl = new URL('../cli/Cargo.toml', import.meta.url);
const cargoToml = readFileSync(cargoTomlUrl, 'utf-8');
const syncedToml = cargoToml.replace(/^version = "[^"]*"/m, `version = "${pkg.version}"`);
if (syncedToml !== cargoToml) {
  writeFileSync(cargoTomlUrl, syncedToml);
  console.log(`synced cli/Cargo.toml -> ${pkg.version}`);
} else {
  console.log('cli/Cargo.toml already in sync');
}

const cargoLockUrl = new URL('../cli/Cargo.lock', import.meta.url);
const cargoLock = readFileSync(cargoLockUrl, 'utf-8');
const syncedCargoLock = cargoLock.replace(
  /(\[\[package\]\]\r?\nname = "yasumaro"\r?\nversion = ")[^"]*(")/,
  `$1${pkg.version}$2`
);
if (syncedCargoLock !== cargoLock) {
  writeFileSync(cargoLockUrl, syncedCargoLock);
  console.log(`synced cli/Cargo.lock -> ${pkg.version}`);
} else {
  console.log('cli/Cargo.lock already in sync');
}
