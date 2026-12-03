/**
 * dashboardDeletePolicy.ts
 * Shared single-entry delete policy for the dashboard panels (PBI
 * 2026-12-03-12).
 *
 * The panels that delete browsing-log rows must agree on one contract:
 * deleteLog first; on success a best-effort legacy removeSavedUrl cleanup
 * whose failure is logged (never surfaced to the user — the SQLite row is
 * already gone); the service error string is returned so the caller decides
 * batch policy. The bulk loops (sqliteHistoryModel.deleteSelectedEntries,
 * researchSessionsPanel bulk delete) both run first-failure-stops over this
 * core, so a policy change here cannot leave one panel on the old behavior.
 *
 * No dispatch/notify here — callers funnel state updates through their own
 * seams (the model's mutateWithInvalidation, the panel's notices).
 */

import { deleteLog, isServiceError } from './dashboardSqliteService.js';
import { removeSavedUrl } from '../utils/storageUrls.js';
import { logError } from '../utils/logger/api.js';
import { ErrorCode } from '../utils/logger/types.js';
import { errorMessage } from '../utils/errorUtils.js';

/**
 * Delete one browsing-log row and run the best-effort legacy URL cleanup.
 *
 * @param id - Browsing-log row id.
 * @param url - Optional saved URL to clean up after the delete succeeded.
 * @returns The service error string when deleteLog failed, null on success.
 *   Callers stop their batch on the first non-null return.
 */
export async function deleteLogWithLegacyCleanup(id: number, url?: string): Promise<string | null> {
  const result = await deleteLog(id);
  if (isServiceError(result)) {
    return result.error;
  }
  if (url) {
    try {
      await removeSavedUrl(url);
    } catch (error) {
      // Legacy cleanup is best-effort (SQLite row is already gone); the
      // failure stays visible via the structured-log seam instead of console.
      void logError('Failed to remove legacy history entry', { error: errorMessage(error) }, ErrorCode.STORAGE_WRITE_FAILURE, 'dashboardDeletePolicy');
    }
  }
  return null;
}
