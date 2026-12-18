#!/usr/bin/env node

/**
 * wxt-build.mjs — run `wxt build` and enforce the build-output contract.
 *
 * WHY: `npm run build` is what contributors and CI actually run, so the
 * contract has to sit on that path. This wrapper streams the build output
 * unchanged (spinners, file list), then checks two things that the raw command
 * leaves as unread warnings:
 *   1. every warning is on the allowlist for this target, and every allowlisted
 *      warning actually appeared (stale entries fail too)
 *   2. built JS files stay inside their per-pattern chunk budgets
 * See scripts/buildWarningContract.mjs for the data and the reasoning.
 *
 * Usage: node scripts/wxt-build.mjs [wxt build args...]
 */

import { spawn } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkChunkBudgets,
  checkWarningContract,
  parseBuildWarnings,
  resolveTarget,
} from './buildWarningContract.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = join(__dirname, '..');
const WXT_BIN = join(ROOT_DIR, 'node_modules', 'wxt', 'bin', 'wxt.mjs');
const DIST_DIR_BY_TARGET = {
  chromium: 'chromium-mv3',
  edge: 'edge-mv3',
  firefox: 'firefox-mv3',
};

const args = process.argv.slice(2);
const target = resolveTarget(args);

/** Collect every built JS file under dist/<target>, relative to that dir. */
function listBuiltJsFiles(distDir) {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.name.endsWith('.js')) {
        files.push({ path: relative(distDir, fullPath), bytes: statSync(fullPath).size });
      }
    }
  };
  walk(distDir);
  return files;
}

/** Human-readable form of a warning id (the `unexpected:` prefix is noise). */
function describeWarningId(id) {
  return id.startsWith('unexpected:') ? id.slice('unexpected:'.length) : id;
}

function reportContractFailure({ unexpected, missing, violations }) {
  process.stderr.write('\nBuild output contract failed.\n');

  for (const id of unexpected) {
    process.stderr.write(`  Unexpected build warning: ${describeWarningId(id)}\n`);
    process.stderr.write(
      '    Fix the cause, or add it to EXPECTED_BUILD_WARNINGS in scripts/buildWarningContract.mjs with a reason.\n',
    );
  }

  for (const id of missing) {
    process.stderr.write(`  Expected build warning did not appear: ${id}\n`);
    process.stderr.write(
      '    Remove the stale entry from EXPECTED_BUILD_WARNINGS (or from that entry\'s targets) so the next real occurrence is not normalized.\n',
    );
  }

  for (const violation of violations) {
    const budget = violation.reason ? `, budget: ${violation.reason}` : '';
    process.stderr.write(
      `  ${violation.path} is ${violation.bytes} B, over its ${violation.maxBytes} B chunk budget${budget}\n`,
    );
    process.stderr.write(
      '    Shrink the chunk, or raise the budget in CHUNK_BUDGETS with the measured value and a reason.\n',
    );
  }
}

function enforceContract(output) {
  const warnings = parseBuildWarnings(output);
  const contract = checkWarningContract({ target, warnings });
  const distDir = join(ROOT_DIR, 'dist', DIST_DIR_BY_TARGET[target]);

  if (!existsSync(distDir)) {
    process.stderr.write(`\nBuild output contract failed: ${distDir} does not exist.\n`);
    process.exit(1);
  }

  const budgets = checkChunkBudgets({ target, files: listBuiltJsFiles(distDir) });

  if (!contract.ok || !budgets.ok) {
    reportContractFailure({
      unexpected: contract.unexpected,
      missing: contract.missing,
      violations: budgets.violations,
    });
    process.exit(1);
  }

  process.stdout.write(
    `Build output contract: ${warnings.length} expected warning(s), chunk budgets hold (${target}).\n`,
  );
}

let output = '';
const child = spawn(process.execPath, [WXT_BIN, 'build', ...args], {
  cwd: ROOT_DIR,
  stdio: ['inherit', 'pipe', 'pipe'],
});

child.stdout.on('data', (chunk) => {
  process.stdout.write(chunk);
  output += chunk.toString();
});
child.stderr.on('data', (chunk) => {
  process.stderr.write(chunk);
  output += chunk.toString();
});

child.on('error', (error) => {
  process.stderr.write(`Failed to start wxt: ${error.message}\n`);
  process.exit(1);
});

child.on('close', (code) => {
  if (code !== 0) process.exit(code ?? 1);
  enforceContract(output);
});
