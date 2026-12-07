/**
 * backupSessionHandlers.ts
 * OPFS-worker handlers for the chunked backup-download session:
 * STAGE_BACKUP_BEGIN / STAGE_BACKUP_CHUNK / STAGE_BACKUP_FINISH /
 * STAGE_BACKUP_ABORT (PBI 2026-12-02-03).
 *
 * Safety invariants (mirroring the restore direction):
 * - The staging name must have been issued by the registry (fail-closed).
 * - BEGIN checkpoints the WAL, enforces the create-side byte budget BEFORE
 *   materializing anything, and copies the live DB to staging: later chunk
 *   reads cannot observe WAL appends (落とし穴: 時間をまたいだスライス読み
 *   は一貫性を壊すため、主ファイルを直接読まない).
 * - CHUNK serves a capped slice of the staging file. Reads are idempotent,
 *   so a transport retry is safe.
 * - FINISH cross-checks the declared totalBytes against the staging file's
 *   real size, then frees staging. A mismatch fails closed with the live DB
 *   untouched (the live DB is never written on this path at all).
 * - ABORT frees staging best-effort. BEGIN sweeps leftovers of earlier
 *   sessions before issuing the name, so a crashed session cannot leak
 *   staging files forever.
 */

import type { HandlerContext } from './handlers.js';
import type {
  StageBackupBeginResult,
  StageBackupChunkPayload,
  StageBackupChunkResult,
  StageBackupFinishPayload,
  StageBackupAbortPayload,
} from './types.js';
import { MAX_ARCHIVE_EXPORT_CHUNK_BYTES } from '../../utils/limits.js';
import {
  assertRegisteredBackupStagingName,
  getBackupStagingRecord,
  prepareBackupOutgoing,
  releaseBackupStaging,
  removeBackupStagingFile,
} from './backupStaging.js';

export async function handleStageBackupBegin(
  ctx: HandlerContext,
): Promise<StageBackupBeginResult> {
  const checkpoint = async (): Promise<void> => {
    try {
      await ctx.engine.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    } catch {
      // Non-WAL mode — ignore.
    }
  };
  return prepareBackupOutgoing(checkpoint);
}

export async function handleStageBackupChunk(
  _ctx: HandlerContext,
  payload: StageBackupChunkPayload,
): Promise<StageBackupChunkResult> {
  assertRegisteredBackupStagingName(payload.stagingName);
  const record = getBackupStagingRecord(payload.stagingName);
  if (!record) {
    throw new Error(`Unknown backup staging file: ${payload.stagingName}`);
  }
  if (!Number.isSafeInteger(payload.offset) || payload.offset < 0) {
    throw new Error('backup_chunk: offset must be a non-negative integer');
  }
  if (!Number.isSafeInteger(payload.length) || payload.length < 1) {
    throw new Error('backup_chunk: length must be a positive integer');
  }
  if (payload.length > MAX_ARCHIVE_EXPORT_CHUNK_BYTES) {
    throw new Error(
      `backup_chunk: length (${payload.length}) exceeds the chunk ceiling (${MAX_ARCHIVE_EXPORT_CHUNK_BYTES})`,
    );
  }
  if (payload.offset >= record.totalBytes) {
    throw new Error(
      `backup_chunk: offset (${payload.offset}) is past the staged total (${record.totalBytes})`,
    );
  }
  const root = await navigator.storage.getDirectory();
  const handle = await root.getFileHandle(payload.stagingName, { create: false });
  const file = await handle.getFile();
  const end = Math.min(payload.offset + payload.length, file.size);
  const slice = await file.slice(payload.offset, end).arrayBuffer();
  return { data: new Uint8Array(slice) };
}

export async function handleStageBackupFinish(
  _ctx: HandlerContext,
  payload: StageBackupFinishPayload,
): Promise<{ finished: true }> {
  assertRegisteredBackupStagingName(payload.stagingName);
  const record = getBackupStagingRecord(payload.stagingName);
  if (!record) {
    throw new Error(`Unknown backup staging file: ${payload.stagingName}`);
  }
  const root = await navigator.storage.getDirectory();
  const handle = await root.getFileHandle(payload.stagingName, { create: false });
  const file = await handle.getFile();
  if (file.size !== record.totalBytes || record.totalBytes !== payload.totalBytes) {
    throw new Error(
      `Backup finish rejected: staged size (${file.size}) / session total (${record.totalBytes}) does not match declared totalBytes (${payload.totalBytes})`,
    );
  }
  releaseBackupStaging(payload.stagingName);
  await removeBackupStagingFile(payload.stagingName);
  return { finished: true };
}

export async function handleStageBackupAbort(
  _ctx: HandlerContext,
  payload: StageBackupAbortPayload,
): Promise<{ aborted: true }> {
  assertRegisteredBackupStagingName(payload.stagingName);
  releaseBackupStaging(payload.stagingName);
  await removeBackupStagingFile(payload.stagingName);
  return { aborted: true };
}
