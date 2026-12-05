/**
 * archiveStaging.ts
 * Offscreen/worker-side registry and lifecycle helpers for archive staging
 * files (`archive_incoming_<uuid>.db` / `archive_outgoing_<uuid>.db`).
 *
 * The registry is the single source of truth for which staging names are
 * legitimate: client-supplied names must have been issued here. This blocks
 * opening `yasumaro.db` as a second engine and path traversal via crafted
 * file names. The registry lives in worker memory — after an offscreen
 * restart every staging name is unknown and must be re-previewed.
 *
 * The registry shell (registry Map, dir-handle test seam, fail-closed
 * issuance, VULN-001 cap guard, TTL eviction, orphan sweep, best-effort
 * removal) is shared with the restore staging registry via
 * stagingRegistryFactory.ts (PBI 2026-12-05-08). This module keeps only the
 * archive-specific parts: the two-kind record, the per-kind name assembly,
 * the scope patch, and the exclude-carrying sweep wrapper. The evict/sweep
 * timing (guard only on the at-cap path; the eviction completes its own
 * OPFS cleanup) is frozen and pinned by stagingEvictSweepTiming.test.ts.
 */

import {
  ARCHIVE_STAGING_NAME_RE,
  isValidStagingName,
  type StagingName,
} from '../../utils/archiveGuards.js';
import { MAX_ARCHIVE_STAGING_SESSIONS, STAGING_SESSION_TTL } from '../../utils/limits.js';
import { createStagingRegistry, type DirHandleProvider } from './stagingRegistryFactory.js';

export type ArchiveStagingKind = 'incoming' | 'outgoing';

export interface ArchiveStagingRecord {
  kind: ArchiveStagingKind;
  createdAt: number;
  /** Phase-A scope captured by archiveCreate (PBI 2026-09-06-02). Phase B
   * cross-checks the archive file's meta against these values. */
  cutoffMs?: number;
  includeDeleted?: boolean;
  maxIdAtArchive?: number;
  recordCount?: number;
}

const shell = createStagingRegistry<ArchiveStagingRecord>({
  // maxSessions / ttl stay referenced on this site so the source-text pin
  // (stagingRegistryCap.test.ts) keeps holding this site's SSOT consumption.
  maxSessions: MAX_ARCHIVE_STAGING_SESSIONS,
  ttl: STAGING_SESSION_TTL,
  namePattern: ARCHIVE_STAGING_NAME_RE,
  validator: isValidStagingName,
  // Preserves the historical fail-closed message texts byte-for-byte.
  nameLabel: 'staging',
  fullMessage: `archive staging registry is full (${MAX_ARCHIVE_STAGING_SESSIONS} live sessions); refusing to issue another staging file`,
});

/** Test seam: inject a fake OPFS root directory handle. */
export function setArchiveStagingDirProviderForTesting(
  provider: DirHandleProvider,
): void {
  shell.setDirProviderForTesting(provider);
}

/** Test seam: clear the registry and provider. */
export function resetArchiveStagingForTesting(): void {
  shell.resetForTesting();
}

/** Per-kind name assembly (domain-specific; the shell owns the fail-closed
 * nonce and the post-issuance validator self-check). */
function issueName(kind: ArchiveStagingKind): StagingName {
  return shell.issueName((nonce) => `archive_${kind}_${nonce}.db`) as StagingName;
}

/**
 * VULN-001 (CWE-400): create-spam guard shared by both prepare entry points.
 * Frozen timing (stagingEvictSweepTiming.test.ts): the guard runs only on
 * the at-cap path — the normal flow gains zero OPFS work — and the eviction
 * itself completes the OPFS cleanup: evicting an entry strips its sweep
 * protection, so the shell's internal orphan sweep removes the evicted
 * session's file without re-implementing file deletion.
 */
async function runCreateGuard(): Promise<void> {
  await shell.evictWithSweepAtCap();
  shell.assertRegistryHasRoom();
}

/** Issue and register an incoming staging name (dashboard writes the bytes). */
export async function prepareIncoming(): Promise<StagingName> {
  await runCreateGuard();
  const name = issueName('incoming');
  shell.registry.set(name, { kind: 'incoming', createdAt: Date.now() });
  return name;
}

/** Issue and register an outgoing staging name (offscreen writes the bytes). */
export async function prepareOutgoing(): Promise<StagingName> {
  await runCreateGuard();
  const name = issueName('outgoing');
  shell.registry.set(name, { kind: 'outgoing', createdAt: Date.now() });
  return name;
}

export function getStagingRecord(name: string): ArchiveStagingRecord | undefined {
  return shell.registry.get(name);
}

export function isStagingRegistered(name: string): boolean {
  return shell.registry.has(name);
}

/**
 * Attach the phase-A scope (cutoff / includeDeleted / maxId) to a registered
 * staging record. Phase B cross-checks the archive file's meta against these
 * values — a swapped file fails closed (PBI 2026-09-06-04).
 */
export function updateStagingRecord(
  name: string,
  patch: Partial<Pick<ArchiveStagingRecord, 'cutoffMs' | 'includeDeleted' | 'maxIdAtArchive' | 'recordCount'>>,
): void {
  const record = shell.registry.get(name);
  if (!record) {
    throw new Error(`Unknown staging file: ${name}`);
  }
  shell.registry.set(name, { ...record, ...patch });
}

/**
 * Assert the name is well-formed AND was issued by this registry.
 * Throws fail-closed — callers must not operate on unknown file names.
 */
export function assertRegisteredStagingName(name: string): void {
  shell.assertRegistered(name);
}

/** Best-effort OPFS removal; missing files are ignored. */
export async function removeStagingFile(name: string): Promise<void> {
  await shell.removeStagingFile(name);
}

/**
 * Unregister and remove a staging file. Throws when the name was never
 * issued (fail-closed against client-specified names).
 */
export async function releaseStaging(name: string): Promise<void> {
  assertRegisteredStagingName(name);
  shell.registry.delete(name);
  await removeStagingFile(name);
}

/**
 * Remove orphan staging files matching the staging name pattern, protecting
 * (a) the explicit exclude set and (b) names registered by the live session.
 * Returns the removed file names. Never touches non-staging files
 * (e.g. `yasumaro.db`).
 */
export async function sweepOrphanStagings(
  exclude: ReadonlySet<string> = new Set<string>(),
): Promise<string[]> {
  return shell.sweepOrphans(exclude);
}
