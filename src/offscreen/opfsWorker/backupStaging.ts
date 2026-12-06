/**
 * backupStaging.ts
 * OPFS-worker-side registry and lifecycle helpers for the chunked backup
 * download session (`backup_outgoing_<uuid>.db`) (PBI 2026-12-02-03).
 *
 * The registry is the single source of truth for which backup staging names
 * are legitimate, so a fabricated or stale name fails closed instead of
 * touching OPFS files by guesswork. The registry lives in worker memory —
 * after a worker restart every staging name is unknown and the in-flight
 * session must restart from backup_begin (the next begin also sweeps the
 * orphaned file away).
 *
 * The registry shell (registry Map, dir-handle test seam, fail-closed
 * issuance, VULN-001 cap guard, TTL eviction, orphan sweep, best-effort
 * removal) is shared with the archive/restore staging registries via
 * stagingRegistryFactory.ts — this module keeps only the backup-specific
 * parts: begin's live-DB copy (WAL checkpoint + budget check + file copy)
 * and the finish size cross-check. The begin timing (an at-cap eviction
 * deletes registry entries only; every begin sweeps orphans
 * unconditionally before the cap re-check) mirrors the restore site, so a
 * crashed session cannot leak staging files forever.
 */

import {
  MAX_BACKUP_FILE_BYTES,
  MAX_BACKUP_STAGING_SESSIONS,
  BACKUP_STAGING_NAME_PREFIX,
  STAGING_SESSION_TTL,
} from '../../utils/limits.js';
import {
  BACKUP_STAGING_NAME_RE,
  isValidBackupStagingName,
  type BackupStagingName,
} from '../../utils/archiveGuards.js';
import { createStagingRegistry, type DirHandleProvider } from './stagingRegistryFactory.js';
import { DB_FILENAME } from '../dbFilename.js';

export interface BackupStagingRecord {
  /** Declared DB size at begin; finish cross-checks it against the staging file. */
  totalBytes: number;
  createdAt: number;
}

const shell = createStagingRegistry<BackupStagingRecord>({
  // maxSessions / ttl stay referenced on this site so the source-text pin
  // (stagingRegistryCap.test.ts) keeps holding this site's SSOT consumption.
  maxSessions: MAX_BACKUP_STAGING_SESSIONS,
  ttl: STAGING_SESSION_TTL,
  namePattern: BACKUP_STAGING_NAME_RE,
  validator: isValidBackupStagingName,
  // Preserves the historical fail-closed message texts' style.
  nameLabel: 'backup staging',
  fullMessage: 'backup staging registry is full (' + MAX_BACKUP_STAGING_SESSIONS + ' live sessions); refusing to begin another backup session',
});

/** Test seam: inject a fake OPFS root directory handle. */
export function setBackupStagingDirProviderForTesting(provider: DirHandleProvider | null): void {
  shell.setDirProviderForTesting(provider);
}

/** Test seam: clear the registry and provider. */
export function resetBackupStagingForTesting(): void {
  shell.resetForTesting();
}

/** Prefix-based name assembly (domain-specific; the shell owns the fail-closed nonce). */
function issueName(): BackupStagingName {
  return shell.issueName(
    (nonce) => `${BACKUP_STAGING_NAME_PREFIX}${nonce}.db`,
  ) as BackupStagingName;
}

export function getBackupStagingRecord(name: string): BackupStagingRecord | undefined {
  return shell.registry.get(name);
}

/**
 * Assert the name is well-formed AND was issued by this registry.
 * Throws fail-closed — callers must not operate on unknown file names.
 */
export function assertRegisteredBackupStagingName(name: string): void {
  shell.assertRegistered(name);
}

/** Best-effort OPFS removal; missing files are ignored. */
export async function removeBackupStagingFile(name: string): Promise<void> {
  await shell.removeStagingFile(name);
}

/**
 * Remove leftover backup staging files from previous (crashed or aborted)
 * sessions. Registered names of the live session are protected, so a
 * concurrent second session cannot be destroyed by the sweep.
 * Returns the removed file names.
 */
export async function sweepOrphanBackupStagings(exclude?: ReadonlySet<string>): Promise<string[]> {
  return shell.sweepOrphans(exclude);
}

/**
 * VULN-001 (CWE-400): create-spam guard with the frozen restore-style timing:
 * an at-cap eviction deletes registry entries only; then EVERY begin sweeps
 * leftovers of earlier sessions unconditionally before the cap is re-checked.
 */
async function runBeginGuard(): Promise<void> {
  await shell.evictDeleteOnlyThenSweep();
  shell.assertRegistryHasRoom();
}

export interface BackupStagingCopy {
  stagingName: BackupStagingName;
  totalBytes: number;
}

/**
 * WAL-checkpoint the live DB, enforce the create-side byte budget, and copy
 * the live DB to a fresh staging file. The budget error text is identical to
 * the former single-shot handleBackup's so the dashboard budget pin keeps
 * passing unchanged.
 *
 * The staging copy (not the live file) is what chunk reads serve: a WAL
 * append landing after the checkpoint would otherwise change the bytes
 * under an in-flight session.
 */
export async function prepareBackupOutgoing(
  checkpoint: () => Promise<void>,
): Promise<BackupStagingCopy> {
  await checkpoint();

  const root = await shell.getRoot();
  const liveHandle = await root.getFileHandle(DB_FILENAME, { create: false });
  const liveFile = await liveHandle.getFile();
  if (liveFile.size > MAX_BACKUP_FILE_BYTES) {
    throw new Error(
      `backup: database file size (${liveFile.size}) exceeds the backup budget (${MAX_BACKUP_FILE_BYTES})`,
    );
  }

  await runBeginGuard();
  const name = issueName();
  const buffer = await liveFile.arrayBuffer();
  const stagingHandle = await root.getFileHandle(name, { create: true });
  const writable = await stagingHandle.createWritable();
  try {
    await writable.write(buffer);
  } finally {
    await writable.close();
  }
  shell.registry.set(name, {
    totalBytes: liveFile.size,
    createdAt: Date.now(),
  });
  return { stagingName: name, totalBytes: liveFile.size };
}

/**
 * Unregister a staging name. The caller owns the file itself (finish removes
 * it after the size cross-check; abort removes it unconditionally).
 */
export function releaseBackupStaging(name: string): void {
  shell.assertRegistered(name);
  shell.registry.delete(name);
}
