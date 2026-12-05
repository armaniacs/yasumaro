/**
 * restoreStaging.ts
 * OPFS-worker-side registry and lifecycle helpers for the chunked restore
 * staging files (`restore_incoming_<uuid>.db`).
 *
 * The registry is the single source of truth for which restore staging names
 * are legitimate, so a fabricated or stale name fails closed instead of
 * touching OPFS files by guesswork. The registry lives in worker memory —
 * after a worker restart every staging name is unknown and the in-flight
 * session must restart from restore_begin (the next begin also sweeps the
 * orphaned file away).
 *
 * The registry shell (registry Map, dir-handle test seam, fail-closed
 * issuance, VULN-001 cap guard, TTL eviction, orphan sweep, best-effort
 * removal) is shared with the archive staging registry via
 * stagingRegistryFactory.ts (PBI 2026-12-05-08) — this module no longer
 * mirrors it by hand. This module keeps only the restore-specific parts:
 * the offset accounting (recordRestoreAppendChunk) and begin's staging-file
 * creation + truncate. The begin timing (an at-cap eviction deletes
 * registry entries only; the unconditional sweep runs on every begin before
 * the cap re-check) is frozen and pinned by stagingEvictSweepTiming.test.ts.
 */

import {
  MAX_RESTORE_STAGING_SESSIONS,
  RESTORE_STAGING_NAME_PREFIX,
  STAGING_SESSION_TTL,
} from '../../utils/limits.js';
import {
  RESTORE_STAGING_NAME_RE,
  isValidRestoreStagingName,
  type RestoreStagingName,
} from '../../utils/archiveGuards.js';
import { createStagingRegistry, type DirHandleProvider } from './stagingRegistryFactory.js';

export interface RestoreStagingRecord {
  /** Declared DB size at begin; commit cross-checks it against the file. */
  totalBytes: number;
  totalChunks: number;
  createdAt: number;
  /** Bytes accepted so far — the next non-retry append must start here. */
  expectedOffset: number;
  /** Appends accepted so far; commit cross-checks it against totalChunks. */
  appendedChunks: number;
  /** Start offset of the most recent accepted append (retry-resend marker). */
  lastAppendOffset: number | null;
}

const shell = createStagingRegistry<RestoreStagingRecord>({
  // maxSessions / ttl stay referenced on this site so the source-text pin
  // (stagingRegistryCap.test.ts) keeps holding this site's SSOT consumption.
  maxSessions: MAX_RESTORE_STAGING_SESSIONS,
  ttl: STAGING_SESSION_TTL,
  namePattern: RESTORE_STAGING_NAME_RE,
  validator: isValidRestoreStagingName,
  // Preserves the historical fail-closed message texts byte-for-byte.
  nameLabel: 'restore staging',
  fullMessage: `restore staging registry is full (${MAX_RESTORE_STAGING_SESSIONS} live sessions); refusing to begin another restore session`,
});

/** Test seam: inject a fake OPFS root directory handle. */
export function setRestoreStagingDirProviderForTesting(provider: DirHandleProvider | null): void {
  shell.setDirProviderForTesting(provider);
}

/** Test seam: clear the registry and provider. */
export function resetRestoreStagingForTesting(): void {
  shell.resetForTesting();
}

/** Prefix-based name assembly (domain-specific; the shell owns the
 * fail-closed nonce and the post-issuance validator self-check). */
function issueName(): RestoreStagingName {
  return shell.issueName(
    (nonce) => `${RESTORE_STAGING_NAME_PREFIX}${nonce}.db`,
  ) as RestoreStagingName;
}

export function getRestoreStagingRecord(name: string): RestoreStagingRecord | undefined {
  return shell.registry.get(name);
}

/**
 * Assert the name is well-formed AND was issued by this registry.
 * Throws fail-closed — callers must not operate on unknown file names.
 */
export function assertRegisteredRestoreStagingName(name: string): void {
  shell.assertRegistered(name);
}

/** Best-effort OPFS removal; missing files are ignored. */
export async function removeRestoreStagingFile(name: string): Promise<void> {
  await shell.removeStagingFile(name);
}

/**
 * Remove leftover restore staging files from previous (crashed or aborted)
 * sessions. Registered names of the live session are protected, so a
 * concurrent second session cannot be destroyed by the sweep.
 * Returns the removed file names.
 */
export async function sweepOrphanRestoreStagings(): Promise<string[]> {
  return shell.sweepOrphans();
}

/**
 * VULN-001 (CWE-400): create-spam guard with the frozen begin timing
 * (stagingEvictSweepTiming.test.ts): an at-cap eviction deletes registry
 * entries only; then EVERY begin sweeps leftovers of earlier sessions
 * unconditionally before the cap is re-checked — a crashed session cannot
 * leak staging files forever, and the evicted sessions' files are removed
 * by that same sweep because deleting their entries strips their sweep
 * protection.
 */
async function runBeginGuard(): Promise<void> {
  await shell.evictDeleteOnlyThenSweep();
  shell.assertRegistryHasRoom();
}

/**
 * Issue and register a fresh restore staging name after sweeping leftovers
 * of earlier sessions. The staging file itself is created (truncated to 0)
 * so append never races a missing handle.
 */
export async function prepareRestoreIncoming(
  totalBytes: number,
  totalChunks: number,
): Promise<string> {
  await runBeginGuard();
  const name = issueName();
  shell.registry.set(name, {
    totalBytes,
    totalChunks,
    createdAt: Date.now(),
    expectedOffset: 0,
    appendedChunks: 0,
    lastAppendOffset: null,
  });

  const root = await shell.getRoot();
  const handle = await root.getFileHandle(name, { create: true });
  const access = await (handle as unknown as {
    createSyncAccessHandle: () => Promise<{
      truncate: (size: number) => void;
      flush: () => void;
      close: () => void;
    }>;
  }).createSyncAccessHandle();
  try {
    access.truncate(0);
    access.flush();
  } finally {
    access.close();
  }
  return name;
}

/**
 * Unregister a staging name. The caller owns the file itself (commit moves
 * it onto the live DB path; abort removes it).
 */
export function releaseRestoreStaging(name: string): void {
  shell.assertRegistered(name);
  shell.registry.delete(name);
}

/**
 * Validate and account one append against the session's offset progression
 * before the caller touches OPFS. A retry (RETRY_SAFE transport) re-sends the
 * same chunk, so an append starting at the previous append's start offset is
 * an idempotent resend; any other offset that is not exactly the expected
 * progression point would leave a gap or overwrite already-accepted bytes
 * behind a size check that cannot detect it, so it fails closed.
 */
export function recordRestoreAppendChunk(
  name: string,
  offset: number,
  byteLength: number,
): void {
  const record = shell.registry.get(name);
  if (!record) {
    throw new Error(`Unknown restore staging file: ${String(name)}`);
  }
  if (offset + byteLength > record.totalBytes) {
    throw new Error(
      `restore_append: offset ${offset} + ${byteLength} bytes would exceed the session's declared totalBytes (${record.totalBytes})`,
    );
  }
  const isResend = record.lastAppendOffset !== null && offset === record.lastAppendOffset;
  if (!isResend && offset !== record.expectedOffset) {
    throw new Error(
      `restore_append: offset ${offset} does not match the expected session offset ${record.expectedOffset}`,
    );
  }
  if (!isResend) {
    record.expectedOffset = offset + byteLength;
    record.appendedChunks += 1;
    record.lastAppendOffset = offset;
  }
}
